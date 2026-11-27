import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional
from engine.debian_probe import collect_top_processes

def analyze_thermal_event(
    temperature_c: float,
    threshold_c: float = 45.0,
    source_host: str = "debian-vitalsim",
    top_n: int = 5,
    process_snapshot: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """
    Correlaciona una lectura térmica con los procesos activos en el servidor Debian
    para determinar si el pico térmico responde a carga lógica o a un problema físico.
    """
    processes = process_snapshot if process_snapshot is not None else collect_top_processes(top_n=top_n, source_host=source_host)
    total_top_cpu = round(sum(p.get("cpu_percent", 0.0) for p in processes), 2)
    dominant = processes[0] if processes else None

    is_alert = temperature_c >= threshold_c
    severity = "CRITICAL" if temperature_c >= (threshold_c + 10.0) else ("WARNING" if is_alert else "INFO")

    if not is_alert:
        cause_type = "OPERACION_NORMAL"
        summary = f"Temperatura estable ({temperature_c:.1f} °C) por debajo del umbral ({threshold_c:.1f} °C)."
        action = "Mantener monitoreo periódico sin activar ventilación forzada."
    elif dominant and dominant.get("cpu_percent", 0.0) >= 50.0:
        cause_type = "CARGA_PROCESO_IDENTIFICADA"
        summary = (
            f"Pico térmico ({temperature_c:.1f} °C) correlacionado con el proceso "
            f"'{dominant['process_name']}' (PID {dominant['pid']}, {dominant['cpu_percent']}% CPU, "
            f"rol {dominant['purpose_inferred']}, privilegio {dominant['privilege_level']})."
        )
        action = "Activar etapa de ventilación (UNO R3) y auditar el proceso dominante o limitar su consumo."
    elif total_top_cpu >= 65.0:
        cause_type = "CARGA_CONCURRENTE_MULTIPLE"
        summary = (
            f"Pico térmico ({temperature_c:.1f} °C) asociado a carga acumulada de {total_top_cpu}% CPU "
            f"entre los {len(processes)} procesos principales."
        )
        action = "Activar ventilación (UNO R3) y revisar concurrencia de servicios en Debian."
    else:
        cause_type = "POSIBLE_ANOMALIA_FISICA_O_FLUJO_AIRE"
        summary = (
            f"Temperatura elevada ({temperature_c:.1f} °C) con baja carga de CPU ({total_top_cpu}%). "
            "Posible obstrucción de flujo de aire, fallo de ventilador o temperatura ambiente alta."
        )
        action = "Verificar estado físico de ventiladores 12V, apertura de gabinete (sensor Reed) y flujo de aire."

    return {
        "analyzed_at": datetime.now(timezone.utc).isoformat(),
        "source_host": source_host,
        "temperature_c": round(temperature_c, 2),
        "threshold_c": round(threshold_c, 2),
        "severity": severity,
        "cause_type": cause_type,
        "summary": summary,
        "recommended_action": action,
        "total_top_cpu_percent": total_top_cpu,
        "dominant_process": dominant,
        "audited_processes": processes,
    }

if __name__ == "__main__":
    result = analyze_thermal_event(temperature_c=52.4, threshold_c=45.0, source_host="macos-local-test", top_n=3)
    print(json.dumps(result, indent=2, ensure_ascii=False))
