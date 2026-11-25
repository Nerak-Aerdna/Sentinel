import os, json
import psycopg
import pandas as pd
import joblib
from sklearn.ensemble import IsolationForest
from dotenv import load_dotenv

load_dotenv()
PGCRYPTO_KEY = os.getenv("PGCRYPTO_KEY")

def get_conn():
    return psycopg.connect(
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD")
    )

def load_pivoted_data(conn):
    query = """
        SELECT measured_at, device_id, COALESCE(value_numeric, raw_value::double precision) AS val
        FROM sensor_readings
        ORDER BY measured_at ASC;
    """
    df = pd.read_sql(query, conn)
    return df.pivot_table(index="measured_at", columns="device_id", values="val").ffill().fillna(0)

def load_weights(conn):
    with conn.cursor() as cur:
        cur.execute("SELECT device_id, base_weight, warning_threshold, critical_threshold, is_veto_sensor FROM sensor_weights;")
        return {
            r[0]: {"weight": float(r[1]), "warn": r[2], "crit": r[3], "veto": r[4]}
            for r in cur.fetchall()
        }

def normalize_sensor_risk(dev_id, val, cfg):
    if cfg["weight"] == 0 or cfg["crit"] is None:
        return 0.0
    if dev_id.startswith("FAN-"):
        return 1.0 if val <= cfg["crit"] else (0.5 if val <= cfg["warn"] else 0.0)
    if dev_id == "RTC-01":
        return 1.0 if val == 0 else 0.0
    return 1.0 if val >= cfg["crit"] else (0.5 if val >= cfg["warn"] else 0.0)

def run_engine():
    conn = get_conn()
    pivoted = load_pivoted_data(conn)
    weights = load_weights(conn)

    feature_cols = [c for c in pivoted.columns if not c.startswith("UI-")]
    X_train = pivoted[feature_cols].iloc[:280]
    model = IsolationForest(n_estimators=100, contamination=0.02, random_state=42)
    model.fit(X_train)
    joblib.dump(model, "models/sentinel_iforest.joblib")

    recent = pivoted.iloc[-4:]
    preds = model.predict(recent[feature_cols])
    scores = model.decision_function(recent[feature_cols])

    with conn.cursor() as cur:
        for idx, (ts, row) in enumerate(recent.iterrows()):
            weighted_sum = 0.0
            veto_triggered = False
            triggers = []

            for dev_id, cfg in weights.items():
                val = float(row.get(dev_id, 0.0))
                s_i = normalize_sensor_risk(dev_id, val, cfg)
                weighted_sum += cfg["weight"] * s_i
                if s_i > 0:
                    triggers.append(f"{dev_id}={val}")
                if cfg["veto"] and s_i >= 1.0:
                    veto_triggered = True

            is_ml_anomaly = (preds[idx] == -1)
            ml_bonus = 25.0 if is_ml_anomaly else 0.0
            risk_score = min(100.0, round((weighted_sum * 100.0) + ml_bonus, 2))

            if veto_triggered or risk_score >= 50.0:
                severity = "critical"
            elif risk_score >= 25.0 or is_ml_anomaly:
                severity = "warning"
            else:
                severity = "info"

            event_type = (
                "thermal_veto" if veto_triggered else
                "vitalsync_intrusion_alert" if severity == "critical" else
                "osint_or_minor_anomaly" if severity == "warning" else
                "normal_telemetry"
            )

            desc = f"[{event_type}] Riesgo: {risk_score}/100 | IA_Anomalia: {is_ml_anomaly} | Activos: {', '.join(triggers) or 'Ninguno'}"
            payload = {
                "target_service": "VitalSync",
                "risk_score": risk_score,
                "ml_anomaly": bool(is_ml_anomaly),
                "ml_decision_score": round(float(scores[idx]), 4),
                "triggers": triggers
            }

            cur.execute("""
                INSERT INTO events (occurred_at, event_type, severity, risk_score, description, payload_json, encrypted_audit)
                VALUES (%s, %s, %s, %s, %s, %s::jsonb, pgp_sym_encrypt(%s, %s));
            """, (ts, event_type, severity, risk_score, desc, json.dumps(payload), json.dumps(payload), PGCRYPTO_KEY))

            print(f"[{severity.upper()}] {desc}")

    conn.commit()
    conn.close()

if __name__ == "__main__":
    run_engine()
