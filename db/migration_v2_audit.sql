-- 1. Tabla de auditoría de procesos, carpetas y permisos en Debian (VitalSync)
CREATE TABLE IF NOT EXISTS server_process_audit (
    audit_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    captured_at TIMESTAMPTZ NOT NULL,
    source_host VARCHAR(64) NOT NULL DEFAULT 'debian-vitalsync',
    pid INTEGER NOT NULL,
    process_name VARCHAR(128) NOT NULL,
    command_line TEXT,
    username VARCHAR(64) NOT NULL,
    user_uid INTEGER NOT NULL,
    privilege_level VARCHAR(24) NOT NULL, -- 'ROOT', 'SUDO_CAPABLE', 'SYSTEM_SERVICE', 'STANDARD_USER'
    working_dir TEXT,                     -- Carpeta base desde donde opera
    target_paths JSONB,                   -- Carpetas/archivos abiertos y sus permisos octales
    purpose_inferred VARCHAR(128),        -- Qué está haciendo (ej. 'MOTOR_BASE_DE_DATOS', 'SERVICIO_VITALSYNC_API')
    cpu_percent DOUBLE PRECISION NOT NULL,
    mem_percent DOUBLE PRECISION NOT NULL,
    io_read_mb DOUBLE PRECISION DEFAULT 0,
    io_write_mb DOUBLE PRECISION DEFAULT 0,
    net_connections JSONB                 -- Puertos/IPs remotas asociadas al PID
);

CREATE INDEX IF NOT EXISTS idx_proc_audit_time ON server_process_audit (captured_at DESC);
CREATE INDEX IF NOT EXISTS idx_proc_audit_cpu ON server_process_audit (cpu_percent DESC);

-- 2. Añadir diagnóstico explicativo estructurado a tus eventos existentes
ALTER TABLE events
    ADD COLUMN IF NOT EXISTS root_cause_analysis JSONB;
