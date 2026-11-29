import os
import time
import secrets
from collections import defaultdict, deque
from typing import Dict, Optional
from fastapi import Header, HTTPException, Request, status

RATE_LIMIT_MAX_REQ = int(os.getenv("RATE_LIMIT_MAX_REQ", "60"))
RATE_LIMIT_WINDOW_SEC = int(os.getenv("RATE_LIMIT_WINDOW_SEC", "60"))
AUTH_MAX_FAILURES = int(os.getenv("AUTH_MAX_FAILURES", "5"))
AUTH_LOCKOUT_SEC = int(os.getenv("AUTH_LOCKOUT_SEC", "60"))

_request_log: Dict[str, deque] = defaultdict(deque)
_failed_auth: Dict[str, int] = defaultdict(int)
_lockout_until: Dict[str, float] = {}


def load_device_tokens() -> Dict[str, str]:
    """Carga tokens por dispositivo desde DEVICE_TOKENS (formato host1:tok1,host2:tok2)."""
    raw = os.getenv("DEVICE_TOKENS", "").strip()
    tokens: Dict[str, str] = {}
    if raw:
        for pair in raw.split(","):
            if ":" in pair:
                dev, tok = pair.split(":", 1)
                dev, tok = dev.strip(), tok.strip()
                if dev and tok:
                    tokens[dev] = tok
    return tokens


def check_rate_limit(client_key: str) -> None:
    now = time.time()
    lock_exp = _lockout_until.get(client_key, 0.0)
    if now < lock_exp:
        retry_after = int(lock_exp - now) + 1
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Cliente bloqueado temporalmente. Reintenta en {retry_after}s.",
            headers={"Retry-After": str(retry_after)},
        )

    window = _request_log[client_key]
    while window and (now - window[0]) > RATE_LIMIT_WINDOW_SEC:
        window.popleft()

    if len(window) >= RATE_LIMIT_MAX_REQ:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Límite de peticiones por minuto excedido.",
            headers={"Retry-After": str(RATE_LIMIT_WINDOW_SEC)},
        )
    window.append(now)


def verify_device_token(
    request: Request,
    x_api_token: Optional[str] = Header(default=None, alias="X-API-Token"),
    x_device_id: Optional[str] = Header(default=None, alias="X-Device-ID"),
) -> str:
    client_ip = request.client.host if request.client else "unknown"
    client_key = f"{client_ip}:{x_device_id or 'anon'}"
    check_rate_limit(client_key)

    if not x_api_token:
        _register_auth_failure(client_key)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Falta X-API-Token")

    device_tokens = load_device_tokens()
    authorized_device: Optional[str] = None

    # 1. Validación estricta por dispositivo si envía X-Device-ID
    if x_device_id and x_device_id in device_tokens:
        if secrets.compare_digest(x_api_token, device_tokens[x_device_id]):
            authorized_device = x_device_id
    else:
        # 2. Búsqueda segura en tokens de dispositivos registrados
        for dev_id, expected_tok in device_tokens.items():
            if secrets.compare_digest(x_api_token, expected_tok):
                authorized_device = dev_id
                break

    # 3. Respaldo temporal con API_INGEST_TOKEN maestro (compatibilidad en transición)
    master_token = os.getenv("API_INGEST_TOKEN", "")
    if not authorized_device and master_token and secrets.compare_digest(x_api_token, master_token):
        authorized_device = x_device_id or "legacy-master"

    if not authorized_device:
        _register_auth_failure(client_key)
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Token de dispositivo inválido")

    _failed_auth.pop(client_key, None)
    return authorized_device


def _register_auth_failure(client_key: str) -> None:
    _failed_auth[client_key] += 1
    if _failed_auth[client_key] >= AUTH_MAX_FAILURES:
        _lockout_until[client_key] = time.time() + AUTH_LOCKOUT_SEC
        _failed_auth[client_key] = 0


def reset_security_state() -> None:
    """Útil para pruebas unitarias."""
    _request_log.clear()
    _failed_auth.clear()
    _lockout_until.clear()
