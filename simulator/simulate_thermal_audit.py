import os
import json
from datetime import datetime, timezone
import psycopg
from dotenv import load_dotenv
from engine.thermal_explainer import analyze_thermal_event

load_dotenv()

def get_db_connection():
    return psycopg.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=os.getenv("DB_PORT", "5432"),
        dbname=os.getenv("DB_NAME", "sentinel_db"),
        user=os.getenv("DB_USER", "sentinel_admin"),
        password=os.getenv("DB_PASSWORD"),
    )

def run_simulated_incident(temp_c: float = 48.7, threshold_c: float = 45.0, simulate_high_cpu: bool = True):
    analysis = analyze_thermal_event(
        temperature_c=temp_c,
        threshold_c=threshold_c,
        source_host="debian-vitalsync-sim",
        top_n=3,
    )

    # Si queremos simular que el proceso dominante disparó la temperatura en VitalSync:
    if simulate_high_cpu and analysis["audited_processes"]:
        dom = analysis["audited_processes"][0]
        dom["process_name"] = "vitalsync-worker"
        dom["purpose_inferred"] = "SERVICIO_VITALSYNC_API"
        dom["cpu_percent"] = 84.5
        dom["io_write_mb"] = 112.4
        analysis = analyze_thermal_event(
            temperature_c=temp_c,
            threshold_c=threshold_c,
            source_host="debian-vitalsync-sim",
            top_n=3,
            process_snapshot=analysis["audited_processes"],
        )

    conn = get_db_connection()
    try:
        with conn.cursor() as cur:
            # 1. Insertar procesos auditados en server_process_audit
            for proc in analysis["audited_processes"]:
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
                        proc["captured_at"],
                        proc["source_host"],
                        proc["pid"],
                        proc["process_name"],
                        proc["command_line"],
                        proc["username"],
                        proc["user_uid"],
                        proc["privilege_level"],
                        proc["working_dir"],
                        json.dumps(proc["target_paths"]),
                        proc["purpose_inferred"],
                        proc["cpu_percent"],
                        proc["mem_percent"],
                        proc["io_read_mb"],
                        proc["io_write_mb"],
                        json.dumps(proc["net_connections"]),
                    ),
                )

            # 2. Insertar el evento térmico enriquecido con root_cause_analysis
            cur.execute(
                """
                INSERT INTO events (
                    device_id, event_type, severity, description, payload_json, root_cause_analysis, occurred_at
                ) VALUES (
                    %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s
                )
                RETURNING event_id;
                """,
                (
                    "TEMP-01",
                    "thermal_alarm",
                    analysis["severity"].lower(),
                    analysis["summary"],
                    json.dumps({"temperature_c": temp_c, "threshold_c": threshold_c}),
                    json.dumps(analysis),
                    datetime.now(timezone.utc),
                ),
            )
            row = cur.fetchone()
            conn.commit()
            print(f"Incidente guardado correctamente. event_id={row[0] if row else 'OK'}")
            print("Diagnóstico:", analysis["summary"])
    finally:
        conn.close()

if __name__ == "__main__":
    run_simulated_incident()
