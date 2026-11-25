# SENTINEL Debian — Núcleo de Datos, Seguridad e IA (SentinelD)

Módulo central de ingesta segura, persistencia cifrada y detección de anomalías físicas/lógicas para la supervisión del servidor Debian (**VitalSync**).

## Arquitectura Implementada
- **Base de Datos:** PostgreSQL 17 con privilegios restringidos (`REVOKE ALL FROM PUBLIC`) y extensión `pgcrypto` para auditoría simétrica cifrada.
- **Transporte Seguro:** API REST en **FastAPI** sobre **HTTPS** (certificado X.509 RSA-4096), autenticación por cabecera (`x-sentinel-token`), control anti-duplicados por secuencia y huella de integridad `SHA-256`.
- **Ponderación e IA:** Evaluación en cascada mediante matriz de pesos (`sensor_weights`) con veto térmico prioritario (`DS18B20`) y detección multivariable no supervisada con **Isolation Forest** (`scikit-learn`).

## Despliegue Rápido (Mac / Raspberry Pi 5)
1. Crear base de datos y ejecutar esquema:
   `psql -U sentinel_admin -d sentinel_db -f db/schema.sql`
   `psql -U sentinel_admin -d sentinel_db -f db/seeds.sql`
2. Configurar entorno Python y variables:
   `python3 -m venv venv && source venv/bin/activate`
   `pip install -r requirements.txt`
   `cp .env.example .env`
3. Generar certificados TLS y levantar API HTTPS:
   `openssl req -x509 -newkey rsa:4096 -nodes -keyout certs/sentinel.key -out certs/sentinel.crt -days 365 -subj "/CN=sentinel-core.local"`
   `uvicorn engine.ingest_api:app --host 0.0.0.0 --port 8443 --ssl-keyfile certs/sentinel.key --ssl-certfile certs/sentinel.crt`
