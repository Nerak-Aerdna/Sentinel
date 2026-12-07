# Sentinel Pad — Monitor NOC 1024×600 (Sentinel Debian V2.0)

Frontend de supervisión en tiempo real estilo NOC diseñado para ejecutarse en modo kiosco sobre **Raspberry Pi 4** con pantalla HDMI de **7.0" (1024×600 px, IPS, sin soporte táctil, con altavoz HDMI)**.

## Características clave

- **Viewport exacto 1024×600 px sin scroll:** Barra superior fija (`44px`) + grid principal (`556px`), optimizado para lectura a ~1 metro de distancia.
- **Operación 100% sin táctil:** Sin modales ni menús ocultos para datos críticos; diagnóstico térmico, procesos y alertas se actualizan automáticamente.
- **Integración FastAPI (OpenAPI V1):**
  - Polling automático cada **3 segundos** a `GET /api/v1/dashboard/status`.
  - Disparo automático de IA Explicable (`GET /api/v1/ai/explain-temperature?temperature_c={temp}&threshold_c=45.0&source_host={host}`) cuando `TEMP-01 >= 42°C` o `thermal_diagnosis.cause_type !== "OPERACION_NORMAL"`.
- **Modo Demo / Fallback automático:** Si la API no responde, muestra el badge `DEMO MODE` y simula telemetría realista con ciclos de pico térmico y recuperación.
- **Alertas sonoras por HDMI:** Web Audio API genera un tono discreto de doble pulso solo al detectar eventos `critical` nuevos.
- **Carrusel automático opcional:** Alterna vistas cada 15 segundos y se pausa automáticamente fijando la Vista 1 cuando aparece una alerta `critical`.

## Atajos de teclado

| Tecla | Acción |
| --- | --- |
| `1` | Vista 1 — Resumen NOC (fija por defecto) |
| `2` | Vista 2 — Auditoría Completa de Procesos y Conexiones Externas |
| `3` | Vista 3 — Historial de Eventos (RCA) y 11 Sensores Registrados |
| `←` / `→` | Cambiar de vista cíclicamente |
| `R` | Activar / desactivar rotación automática (cada 15 s) |
| `M` | Silenciar / activar alertas de audio HDMI |
| `I` | Mostrar / ocultar **Detalle técnico** (códigos de sensor, `PID`, `RPM`, `g`, `RISK`, `I/O MB`) |
| `L` | Cambiar entre **Tema Blanco Frío** (por defecto) y **Tema Oscuro Neón** |
| `D` | Activar / desactivar Modo Demo manual |
| `T` | *(En Modo Demo)* Forzar / liberar simulación instantánea de pico térmico crítico |

## Instalación y ejecución

Requiere **Node.js 20 LTS** o superior.

```bash
cd sentinel-pad
npm install
npm run dev
```

### Variables de entorno

- Desarrollo (`.env.development`): `VITE_API_BASE_URL=http://127.0.0.1:8000`
- Producción (`.env.production`): `VITE_API_BASE_URL=https://sentinel-db.local:8443`

### Compilación y despliegue kiosco en Raspberry Pi 4

```bash
npm run build
npm run preview
chmod +x scripts/start-kiosk.sh
./scripts/start-kiosk.sh http://127.0.0.1:4173
```
