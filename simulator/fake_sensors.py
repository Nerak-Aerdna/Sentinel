import os, json, hashlib, random
from datetime import datetime, timezone, timedelta
import psycopg
from dotenv import load_dotenv

load_dotenv()

def get_conn():
    return psycopg.connect(
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD")
    )

def generate_sample(mode="normal_vitalsync"):
    data = {
        "TEMP-01":   ("temperature",      round(random.uniform(25.0, 30.5), 2), "°C",      None, "valid"),
        "THERM-01":  ("analog_raw",       None,                               "raw_adc", random.randint(430, 500), "uncalibrated"),
        "REED-01":   ("contact_state",    0.0,                                "bool",    0,    "valid"),
        "REED-02":   ("contact_state",    0.0,                                "bool",    0,    "valid"),
        "FAN-01":    ("rpm",              round(random.uniform(1450, 1650), 0),"rpm",    None, "valid"),
        "FAN-02":    ("rpm",              round(random.uniform(1450, 1650), 0),"rpm",    None, "valid"),
        "FAN-03":    ("pulse_ok",         1.0,                                "bool",    1,    "valid"),
        "RTC-01":    ("rtc_valid",        1.0,                                "bool",    1,    "valid"),
        "UI-JOY-01": ("button_state",     0.0,                                "bool",    0,    "valid"),
        "UI-ENC-01": ("selected_profile", 1.0,                                "code",    1,    "valid"),
        "NET-DEB-01":("anomaly_score",    round(random.uniform(0.05, 0.22), 3),"score",  None, "valid"),
    }

    if mode == "osint_scan_noise":
        data["NET-DEB-01"] = ("anomaly_score", 0.42, "score", None, "valid")
    elif mode == "dos_flood_vitalsync":
        data["NET-DEB-01"] = ("anomaly_score", 0.94, "score", None, "valid")
        data["TEMP-01"]    = ("temperature", 38.6, "°C", None, "valid")
        data["THERM-01"]   = ("analog_raw", None, "raw_adc", 710, "uncalibrated")
    elif mode == "physical_and_vitalsync_breach":
        data["REED-01"]    = ("contact_state", 1.0, "bool", 1, "valid")
        data["NET-DEB-01"] = ("anomaly_score", 0.89, "score", None, "valid")
    elif mode == "thermal_veto":
        data["TEMP-01"]    = ("temperature", 44.5, "°C", None, "valid")

    return data

def run_simulation():
    conn = get_conn()
    base_time = datetime.now(timezone.utc) - timedelta(minutes=310)
    scenarios = (["normal_vitalsync"] * 300) + [
        "osint_scan_noise",
        "dos_flood_vitalsync",
        "physical_and_vitalsync_breach",
        "thermal_veto"
    ]

    with conn.cursor() as cur:
        for seq, mode in enumerate(scenarios, start=1):
            ts = base_time + timedelta(minutes=seq)
            sample = generate_sample(mode)
            payload_str = json.dumps({"seq": seq, "target": "VitalSync", "mode": mode, "ts": ts.isoformat()}, sort_keys=True)
            payload_hash = hashlib.sha256(payload_str.encode()).hexdigest()

            cur.execute("""
                INSERT INTO telemetry_batches (received_at, source_device, protocol_version, sequence_number, payload_hash)
                VALUES (%s, %s, %s, %s, %s)
                ON CONFLICT (source_device, sequence_number) DO NOTHING;
            """, (ts, "UNO_Q_BRIDGE", "v1.0", seq, payload_hash))

            for dev_id, (metric, val_num, unit, raw_val, qual) in sample.items():
                src = "DEBIAN_VITALSYNC" if dev_id == "NET-DEB-01" else "UNO_R3"
                cur.execute("""
                    INSERT INTO sensor_readings (device_id, measured_at, metric, value_numeric, unit, raw_value, quality, source)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s);
                """, (dev_id, ts, metric, val_num, unit, raw_val, qual, src))

    conn.commit()
    conn.close()
    print(f"Simulación VitalSync completada: {len(scenarios)} ciclos (3,344 lecturas) insertados con hash SHA-256.")

if __name__ == "__main__":
    run_simulation()
