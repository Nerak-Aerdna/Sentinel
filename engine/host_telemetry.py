import ipaddress
import os
from typing import Any, Dict, List, Optional
import psutil

STANDARD_PORTS = {53, 80, 123, 443, 5432, 8000, 8443}


def get_internal_temperatures() -> Dict[str, Any]:
    """Lee sensores térmicos internos (lm-sensors/psutil o sysfs en Raspberry Pi)."""
    readings: Dict[str, float] = {}
    cpu_temp: Optional[float] = None
    source = "unavailable"

    if hasattr(psutil, "sensors_temperatures"):
        try:
            temps = psutil.sensors_temperatures() or {}
            for chip, entries in temps.items():
                for entry in entries:
                    if entry.current is None:
                        continue
                    label = f"{chip}:{entry.label or 'temp'}"
                    readings[label] = round(float(entry.current), 2)
                    if cpu_temp is None and any(
                        k in (chip + (entry.label or "")).lower()
                        for k in ("cpu", "core", "package", "soc", "k10temp")
                    ):
                        cpu_temp = round(float(entry.current), 2)
            if readings:
                source = "psutil"
                if cpu_temp is None:
                    cpu_temp = next(iter(readings.values()))
        except Exception:
            pass

    # Respaldo directo para Raspberry Pi / Debian sin lm-sensors
    thermal_zone = "/sys/class/thermal/thermal_zone0/temp"
    if cpu_temp is None and os.path.exists(thermal_zone):
        try:
            with open(thermal_zone, "r") as f:
                raw_mc = float(f.read().strip())
            cpu_temp = round(raw_mc / 1000.0, 2)
            readings["sysfs:thermal_zone0"] = cpu_temp
            source = "sysfs"
        except Exception:
            pass

    return {
        "cpu_temp_c": cpu_temp,
        "sensors": readings,
        "source": source,
    }


def _extract_ip_port(conn: Any) -> Optional[tuple]:
    if isinstance(conn, dict):
        ip = conn.get("remote_ip") or conn.get("raddr_ip") or conn.get("ip")
        port = conn.get("remote_port") or conn.get("raddr_port") or conn.get("port")
        if ip:
            return str(ip), int(port) if port is not None else None
    elif isinstance(conn, str) and ":" in conn:
        host_part, port_part = conn.rsplit(":", 1)
        host_part = host_part.strip("[]")
        try:
            return host_part, int(port_part)
        except ValueError:
            return host_part, None
    return None


def analyze_network_destinations(process_snapshot: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Clasifica destinos de red de procesos en internos, externos y puertos inusuales."""
    external_endpoints: List[Dict[str, Any]] = []
    unusual_destinations: List[Dict[str, Any]] = []
    seen = set()

    for proc in process_snapshot or []:
        conns = proc.get("net_connections")
        if not isinstance(conns, list):
            continue
        pname = proc.get("process_name", "unknown")
        user = proc.get("username", "unknown")

        for conn in conns:
            parsed = _extract_ip_port(conn)
            if not parsed:
                continue
            ip_str, port = parsed
            try:
                ip_obj = ipaddress.ip_address(ip_str)
            except ValueError:
                continue

            if ip_obj.is_loopback or ip_obj.is_private or ip_obj.is_link_local:
                continue

            key = (pname, ip_str, port)
            if key in seen:
                continue
            seen.add(key)

            entry = {
                "process_name": pname,
                "username": user,
                "remote_ip": ip_str,
                "remote_port": port,
            }
            external_endpoints.append(entry)

            if port is not None and port not in STANDARD_PORTS:
                unusual_destinations.append(
                    {**entry, "reason": f"Puerto saliente no estándar ({port})"}
                )

    return {
        "total_external": len(external_endpoints),
        "external_endpoints": external_endpoints,
        "unusual_destinations": unusual_destinations,
    }
