import os
import json
from typing import Any, Dict, List, Optional
import psycopg
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import BaseModel, Field
from dotenv import load_dotenv
from engine.thermal_explainer import analyze_thermal_event

load_dotenv()

router = APIRouter(prefix="/api/v1", tags=["Server Audit & Explainable AI"])

def verify_ingest_token(x_api_token: str = Header(..., alias="X-API-Token")):
    expected = os.getenv("API_INGEST_TOKEN")
    if not expected or x_api_token != expected:
        raise HTTPException(status_code=401, detail="Token de ingesta inválido o ausente.")

def get_db_conn():
    return psycopg.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=os.getenv("DB_PORT", "5432"),
        dbname=os.getenv("DB_NAME", "sentinel_db"),
        user=os.getenv("DB_USER", "sentinel_admin"),
        password=os.getenv("DB_PASSWORD"),
    )

class ProcessSnapshotIn(BaseModel):
    captured_at: str
    source_host: str = "debian-vitalsync"
    pid: int
    process_name: str
    command_line: Optional[str] = None
    username: str
    user_uid: int
    privilege_level: str
    working_dir: Optional[str] = None
    target_paths: List[Dict[str, Any]] = Field(default_factory=list)
    purpose_inferred: Optional[str] = None
    cpu_percent: float
    mem_percent: float
    io_read_mb: float = 0.0
    io_write_mb: float = 0.0
    net_connections: List[Dict[str, Any]] = Field(default_factory=list)

class AuditBatchIn(BaseModel):
    source_host: str = "debian-vitalsync"
    processes: List[ProcessSnapshotIn]

@router.post("/system-audit", dependencies=[Depends(verify_ingest_token)])
def ingest_system_audit(batch: AuditBatchIn):
    if not batch.processes:
        raise HTTPException(status_code=400, detail="La lista de procesos está vacía.")

    conn = get_db_conn()
    try:
        with conn.cursor() as cur:
            for p in batch.processes:
                cur.execute(
                    """
                    INSERT INTO server_process_audit (
                        captured_at, source_host, pid, process_name, command_line,
                        username, user_uid, privilege_level, working_dir, target_paths,
                        purpose_inferred, cpu_percent, mem_percent, io_read_mb, io_write_mb,
                        net_connections
                    ) VALUES (
                        %s, %s, %s, %s, %s,
                        %s, %s, %s, %s, %s::jsonb,
                        %s, %s, %s, %s, %s,
                        %s::jsonb
                    )
                    """,
                    (
                        p.captured_at, p.source_host, p.pid, p.process_name, p.command_line,
                        p.username, p.user_uid, p.privilege_level, p.working_dir, json.dumps(p.target_paths),
                        p.purpose_inferred, p.cpu_percent, p.mem_percent, p.io_read_mb, p.io_write_mb,
                        json.dumps(p.net_connections),
                    ),
                )
        conn.commit()
        return {"status": "ok", "inserted": len(batch.processes), "source_host": batch.source_host}
    finally:
        conn.close()

@router.get("/ai/explain-temperature")
def explain_temperature(
    temperature_c: float = Query(..., description="Temperatura actual en °C (ej. desde TEMP-01)"),
    threshold_c: float = Query(45.0, description="Umbral térmico configurado"),
    source_host: str = Query("debian-vitalsync", description="Host objetivo"),
):
    conn = get_db_conn()
    recent_procs: List[Dict[str, Any]] = []
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT captured_at, source_host, pid, process_name, command_line,
                       username, user_uid, privilege_level, working_dir, target_paths,
                       purpose_inferred, cpu_percent, mem_percent, io_read_mb, io_write_mb,
                       net_connections
                FROM server_process_audit
                WHERE source_host = %s
                ORDER BY captured_at DESC, cpu_percent DESC
                LIMIT 5;
                """,
                (source_host,),
            )
            cols = [desc[0] for desc in cur.description]
            for row in cur.fetchall():
                item = dict(zip(cols, row))
                item["captured_at"] = item["captured_at"].isoformat()
                recent_procs.append(item)
    finally:
        conn.close()

    return analyze_thermal_event(
        temperature_c=temperature_c,
        threshold_c=threshold_c,
        source_host=source_host,
        process_snapshot=recent_procs if recent_procs else None,
    )
