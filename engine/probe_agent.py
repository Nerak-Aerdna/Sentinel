import os
import sys
import time
import json
import ssl
import socket
import logging
import urllib.request
import urllib.error
from dotenv import load_dotenv
from engine.debian_probe import collect_top_processes

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] sentinel-probe: %(message)s",
)

API_URL = os.getenv("SENTINEL_AUDIT_URL", "http://127.0.0.1:8000/api/v1/system-audit")
API_TOKEN = os.getenv("API_INGEST_TOKEN", "")
SOURCE_HOST = os.getenv("SENTINEL_HOST_ID", socket.gethostname())
INTERVAL_SEC = int(os.getenv("PROBE_INTERVAL_SEC", "10"))
TOP_N = int(os.getenv("PROBE_TOP_N", "5"))
TLS_INSECURE = os.getenv("SENTINEL_TLS_INSECURE", "false").lower() == "true"

def send_snapshot() -> bool:
    if not API_TOKEN:
        logging.error("API_INGEST_TOKEN no está configurado en el entorno.")
        return False

    processes = collect_top_processes(top_n=TOP_N, source_host=SOURCE_HOST)
    payload = json.dumps({
        "source_host": SOURCE_HOST,
        "processes": processes,
    }).encode("utf-8")

    req = urllib.request.Request(
        API_URL,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "X-Device-ID": SOURCE_HOST, "X-API-Token": API_TOKEN,
        },
        method="POST",
    )

    ctx = None
    if API_URL.startswith("https://") and TLS_INSECURE:
        ctx = ssl._create_unverified_context()

    try:
        with urllib.request.urlopen(req, timeout=8, context=ctx) as resp:
            body = resp.read().decode("utf-8")
            logging.info("Snapshot enviado (%s procesos) -> HTTP %s: %s", len(processes), resp.status, body)
            return True
    except urllib.error.HTTPError as e:
        logging.error("Error HTTP %s al enviar snapshot: %s", e.code, e.read().decode("utf-8", errors="ignore"))
    except Exception as e:
        logging.warning("Fallo de red al contactar %s: %s", API_URL, e)
    return False

def main():
    once = "--once" in sys.argv
    logging.info("Iniciando agente SentinelD | host=%s | destino=%s | intervalo=%ss", SOURCE_HOST, API_URL, INTERVAL_SEC)
    if once:
        ok = send_snapshot()
        sys.exit(0 if ok else 1)

    while True:
        send_snapshot()
        time.sleep(INTERVAL_SEC)

if __name__ == "__main__":
    main()
