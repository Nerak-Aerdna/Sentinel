import os, json, hashlib
from datetime import datetime
from typing import List, Optional
import psycopg
import joblib
import pandas as pd
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()
from engine.security import verify_device_token

API_TOKEN = os.getenv("API_INGEST_TOKEN")
PGCRYPTO_KEY = os.getenv("PGCRYPTO_KEY")

app = FastAPI(title="SENTINEL Debian Core Ingest API", version="1.0.0")

from engine.audit_router import router as audit_router
app.include_router(audit_router)

class SensorItem(BaseModel):
    device_id: str
    metric: str
    value_numeric: Optional[float] = None
    unit: Optional[str] = None
    raw_value: Optional[int] = None
    quality: str = "valid"
    source: str = "UNO_R3"

class TelemetryBatchIn(BaseModel):
    source_device: str
    protocol_version: str = "v1.0"
    sequence_number: int
    measured_at: datetime
    readings: List[SensorItem]

def get_conn():
    return psycopg.connect(
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD")
    )


from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {"status": "online", "tls": True, "target": "VitalSync Monitor"}

@app.post("/api/v1/telemetry")
def ingest_telemetry(batch: TelemetryBatchIn, device_id: str = Depends(verify_device_token)):

    payload_str = json.dumps(batch.model_dump(mode="json"), sort_keys=True)
    payload_hash = hashlib.sha256(payload_str.encode()).hexdigest()

    conn = get_conn()
    try:
        with conn.cursor() as cur:
            # 1. Registrar lote con control anti-duplicados
            cur.execute("""
                INSERT INTO telemetry_batches (received_at, source_device, protocol_version, sequence_number, payload_hash)
                VALUES (now(), %s, %s, %s, %s)
                ON CONFLICT (source_device, sequence_number) DO NOTHING
                RETURNING batch_id;
            """, (batch.source_device, batch.protocol_version, batch.sequence_number, payload_hash))

            if cur.fetchone() is None:
                raise HTTPException(status_code=409, detail="Lote duplicado (sequence_number ya registrado)")

            # 2. Insertar lecturas de sensores
            for item in batch.readings:
                cur.execute("""
                    INSERT INTO sensor_readings (device_id, measured_at, metric, value_numeric, unit, raw_value, quality, source)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s);
                """, (item.device_id, batch.measured_at, item.metric, item.value_numeric, item.unit, item.raw_value, item.quality, item.source))

            # 3. Evaluación rápida de veto térmico y ponderación en tiempo real
            cur.execute("SELECT device_id, base_weight, warning_threshold, critical_threshold, is_veto_sensor FROM sensor_weights;")
            weights = {r[0]: {"w": float(r[1]), "warn": r[2], "crit": r[3], "veto": r[4]} for r in cur.fetchall()}

            weighted_sum = 0.0
            veto = False
            triggers = []

            for item in batch.readings:
                cfg = weights.get(item.device_id)
                val = item.value_numeric if item.value_numeric is not None else float(item.raw_value or 0)
                if not cfg or cfg["w"] == 0 or cfg["crit"] is None:
                    continue
                s_i = 0.0
                if item.device_id.startswith("FAN-"):
                    s_i = 1.0 if val <= cfg["crit"] else (0.5 if val <= cfg["warn"] else 0.0)
                elif item.device_id == "RTC-01":
                    s_i = 1.0 if val == 0 else 0.0
                else:
                    s_i = 1.0 if val >= cfg["crit"] else (0.5 if val >= cfg["warn"] else 0.0)

                weighted_sum += cfg["w"] * s_i
                if s_i > 0:
                    triggers.append(f"{item.device_id}={val}")
                if cfg["veto"] and s_i >= 1.0:
                    veto = True

            risk_score = round(weighted_sum * 100.0, 2)
            if veto or risk_score >= 25.0:
                severity = "critical" if (veto or risk_score >= 50.0) else "warning"
                ev_type = "thermal_veto" if veto else "realtime_weighted_alert"
                desc = f"[{ev_type}] Riesgo: {risk_score}/100 | Activos: {', '.join(triggers)}"
                payload = {"risk_score": risk_score, "triggers": triggers, "hash": payload_hash}
                cur.execute("""
                    INSERT INTO events (occurred_at, event_type, severity, risk_score, description, payload_json, encrypted_audit)
                    VALUES (%s, %s, %s, %s, %s, %s::jsonb, pgp_sym_encrypt(%s, %s));
                """, (batch.measured_at, ev_type, severity, risk_score, desc, json.dumps(payload), json.dumps(payload), PGCRYPTO_KEY))

        conn.commit()
        return {"status": "accepted", "payload_hash": payload_hash, "risk_score": risk_score, "veto": veto}
    finally:
        conn.close()


class SensorV2Item(BaseModel):
    model: str
    type: str
    value: Optional[float] = None
    unit: Optional[str] = None
    status: str = "ok"
    sensor_id: Optional[str] = None

class CoolingV2(BaseModel):
    mode: str = "automatic"

class TelemetryV2In(BaseModel):
    project: str = "sentinel_debian"
    version: str = "2.0"
    device: str = "arduino_uno_q"
    timestamp: datetime
    sensors: List[SensorV2Item]
    cooling: Optional[CoolingV2] = None

MODEL_TO_DEVICE_ID = {
    "DS18B20": "TEMP-01",
    "DHT11": "DHT11-01",
    "MPU6050": "MPU6050-01",
    "REED SWITCH": "REED-01",
    "DS1302": "RTC-01",
}

@app.post("/api/v1/telemetry/v2")
def ingest_telemetry_v2(payload_v2: TelemetryV2In, device_id: str = Depends(verify_device_token)):
    conn = get_conn()
    inserted = 0
    try:
        with conn.cursor() as cur:
            for s in payload_v2.sensors:
                model_key = s.model.strip().upper()
                if model_key == "REED SWITCH" and s.sensor_id == "door_02":
                    mapped_id = "REED-02"
                else:
                    mapped_id = MODEL_TO_DEVICE_ID.get(model_key, s.model[:32])

                cur.execute("""
                    INSERT INTO sensor_readings (device_id, measured_at, metric, value_numeric, unit, raw_value, quality, source)
                    VALUES (%s, %s, %s, %s, %s, NULL, %s, %s);
                """, (
                    mapped_id,
                    payload_v2.timestamp,
                    s.type,
                    s.value,
                    s.unit,
                    "valid" if s.status == "ok" else s.status,
                    payload_v2.device,
                ))
                inserted += 1

            if payload_v2.cooling:
                cur.execute("""
                    INSERT INTO controller_states (recorded_at, selected_profile, thermal_state, fan_command, buzzer_state, led_state)
                    VALUES (%s, %s, 'normal', 0, false, 'green');
                """, (payload_v2.timestamp, payload_v2.cooling.mode.upper()))

        conn.commit()
        return {
            "status": "accepted_v2",
            "device": payload_v2.device,
            "readings_inserted": inserted,
            "cooling_mode": payload_v2.cooling.mode if payload_v2.cooling else None,
        }
    finally:
        conn.close()
