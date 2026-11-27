import os
import stat
from datetime import datetime, timezone
from typing import Any, Dict, List
import psutil

PURPOSE_SIGNATURES = {
    "postgres": "MOTOR_BASE_DE_DATOS",
    "postgresql": "MOTOR_BASE_DE_DATOS",
    "uvicorn": "API_SENTINEL_O_VITALSYNC",
    "gunicorn": "API_WEB_PYTHON",
    "python": "SCRIPT_O_MICROSERVICIO_PYTHON",
    "python3": "SCRIPT_O_MICROSERVICIO_PYTHON",
    "node": "SERVICIO_BACKEND_NODEJS",
    "dockerd": "MOTOR_CONTENEDORES_DOCKER",
    "containerd": "RUNTIME_CONTENEDORES",
    "nginx": "PROXY_INVERSO_WEB",
    "sshd": "ACCESO_REMOTO_SSH",
}

def _classify_privilege(uid: int, username: str) -> str:
    if uid == 0 or username == "root":
        return "ROOT"
    if username.startswith("_") or username in {"postgres", "www-data", "systemd-network", "nobody", "daemon"}:
        return "SYSTEM_SERVICE"
    return "STANDARD_USER"

def _infer_purpose(name: str, cmdline: str) -> str:
    low_name = name.lower()
    low_cmd = cmdline.lower()
    if "vitalsync" in low_cmd or "vitalsim" in low_cmd:
        return "SERVICIO_VITALSIM_VITALSYNC"
    if "sentinel" in low_cmd:
        return "AGENT_O_API_SENTINEL"
    for key, label in PURPOSE_SIGNATURES.items():
        if key in low_name or key in low_cmd:
            return label
    return "PROCESO_SISTEMA_O_USUARIO"

def _inspect_paths(proc: psutil.Process, limit: int = 5) -> List[Dict[str, str]]:
    paths_info = []
    try:
        for f in proc.open_files()[:limit]:
            perms = "N/A"
            try:
                st = os.stat(f.path)
                perms = oct(stat.S_IMODE(st.st_mode))
            except OSError:
                pass
            paths_info.append({"path": f.path, "mode": perms})
    except (psutil.AccessDenied, psutil.NoSuchProcess, psutil.ZombieProcess):
        pass
    return paths_info

def _inspect_network(proc: psutil.Process, limit: int = 5) -> List[Dict[str, Any]]:
    conns = []
    try:
        for c in proc.net_connections(kind="inet")[:limit]:
            conns.append({
                "laddr": f"{c.laddr.ip}:{c.laddr.port}" if c.laddr else None,
                "raddr": f"{c.raddr.ip}:{c.raddr.port}" if c.raddr else None,
                "status": c.status,
            })
    except (psutil.AccessDenied, psutil.NoSuchProcess, psutil.ZombieProcess):
        pass
    return conns

def collect_top_processes(top_n: int = 5, source_host: str = "debian-vitalsim") -> List[Dict[str, Any]]:
    # Primera pasada para inicializar el cálculo de CPU en psutil
    for p in psutil.process_iter():
        try:
            p.cpu_percent(interval=None)
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass

    psutil.cpu_percent(interval=0.25)
    captured_at = datetime.now(timezone.utc).isoformat()
    snapshots = []

    for proc in psutil.process_iter(["pid", "name", "username", "cmdline", "cpu_percent", "memory_percent"]):
        try:
            info = proc.info
            cpu = round(info.get("cpu_percent") or 0.0, 2)
            mem = round(info.get("memory_percent") or 0.0, 2)
            pid = info["pid"]
            if pid == 0:
                continue

            name = info.get("name") or "unknown"
            username = info.get("username") or "unknown"
            cmdline_list = info.get("cmdline") or []
            cmdline = " ".join(cmdline_list)[:500] if cmdline_list else name

            try:
                uid = proc.uids().real
            except (psutil.AccessDenied, psutil.NoSuchProcess, AttributeError):
                uid = 0 if username == "root" else -1

            try:
                cwd = proc.cwd()
            except (psutil.AccessDenied, psutil.NoSuchProcess):
                cwd = None

            io_read_mb = 0.0
            io_write_mb = 0.0
            try:
                io = proc.io_counters()
                io_read_mb = round(io.read_bytes / (1024 * 1024), 2)
                io_write_mb = round(io.write_bytes / (1024 * 1024), 2)
            except (psutil.AccessDenied, psutil.NoSuchProcess, AttributeError):
                pass

            snapshots.append({
                "captured_at": captured_at,
                "source_host": source_host,
                "pid": pid,
                "process_name": name,
                "command_line": cmdline,
                "username": username,
                "user_uid": uid,
                "privilege_level": _classify_privilege(uid, username),
                "working_dir": cwd,
                "target_paths": _inspect_paths(proc),
                "purpose_inferred": _infer_purpose(name, cmdline),
                "cpu_percent": cpu,
                "mem_percent": mem,
                "io_read_mb": io_read_mb,
                "io_write_mb": io_write_mb,
                "net_connections": _inspect_network(proc),
            })
        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            continue

    snapshots.sort(key=lambda x: (x["cpu_percent"], x["mem_percent"]), reverse=True)
    return snapshots[:top_n]

if __name__ == "__main__":
    import json
    print(json.dumps(collect_top_processes(top_n=3, source_host="macos-local-test"), indent=2))
