import os
import logging
import psycopg
from dotenv import load_dotenv

load_dotenv()
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] retention: %(message)s")

RAW_RETENTION_DAYS = int(os.getenv("RAW_RETENTION_DAYS", "14"))
EVENT_RETENTION_DAYS = int(os.getenv("EVENT_RETENTION_DAYS", "90"))

def run_retention():
    conn = psycopg.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=os.getenv("DB_PORT", "5432"),
        dbname=os.getenv("DB_NAME", "sentinel_db"),
        user=os.getenv("DB_USER", "sentinel_admin"),
        password=os.getenv("DB_PASSWORD"),
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM server_process_audit WHERE captured_at < NOW() - (%s || ' days')::interval;",
                (RAW_RETENTION_DAYS,),
            )
            deleted_procs = cur.rowcount

            cur.execute(
                "DELETE FROM sensor_readings WHERE measured_at < NOW() - (%s || ' days')::interval;",
                (RAW_RETENTION_DAYS,),
            )
            deleted_sensors = cur.rowcount

            cur.execute(
                "DELETE FROM events WHERE occurred_at < NOW() - (%s || ' days')::interval;",
                (EVENT_RETENTION_DAYS,),
            )
            deleted_events = cur.rowcount

        conn.commit()
        logging.info(
            "Limpieza completada | procesos=%d | sensores=%d | eventos=%d",
            deleted_procs, deleted_sensors, deleted_events,
        )
    finally:
        conn.close()

if __name__ == "__main__":
    run_retention()
