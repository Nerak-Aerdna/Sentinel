import type {
  CoolingProfile,
  DashboardSnapshot,
  NetConnection,
  ProcessAudit,
  SecurityEvent,
  SensorStatusItem,
  Severity,
} from '../types/sentinel';

/**
 * Generador realista de Modo Demo / Fallback sin backend.
 * Simula ciclo térmico progresivo:
 *  - Ticks 0..5: Operación normal (~31.8°C - 33.4°C)
 *  - Ticks 6..9: Elevación térmica warning (~37.5°C - 40.8°C)
 *  - Ticks 10..15: Pico térmico crítico (~43.8°C - 46.6°C) con disparo automático de IA Explicable y proceso root anómalo
 *  - Ticks 16..19: Enfriamiento TURBO y recuperación progresiva
 */
export function generateDemoSnapshot(
  tick: number,
  forceSpike: boolean,
  prevTempC?: number
): DashboardSnapshot {
  const now = new Date();
  const isoNow = now.toISOString();
  const rtcStr = now.toTimeString().slice(0, 8);

  const cyclePos = forceSpike ? 12 : tick % 20;
  const jitter = (seed: number, amp: number) =>
    Number((Math.sin(tick * 1.7 + seed) * amp).toFixed(2));

  let phase: 'normal' | 'warning' | 'spike' | 'cooldown' = 'normal';
  if (cyclePos >= 10 && cyclePos <= 15) phase = 'spike';
  else if (cyclePos >= 6 && cyclePos <= 9) phase = 'warning';
  else if (cyclePos >= 16) phase = 'cooldown';

  const baseTempMap = {
    normal: 32.4,
    warning: 38.6 + (cyclePos - 6) * 0.85,
    spike: 43.9 + Math.min(2.6, (cyclePos - 10) * 0.65),
    cooldown: 39.2 - (cyclePos - 16) * 1.7,
  };

  const serverTempC = Number((baseTempMap[phase] + jitter(1, 0.35)).toFixed(1));
  const serverTempDeltaC =
    prevTempC !== undefined ? Number((serverTempC - prevTempC).toFixed(1)) : 0.2;

  const ambientTempC = Number((23.6 + (phase === 'spike' ? 1.4 : 0) + jitter(2, 0.2)).toFixed(1));
  const ambientHumidityPct = Math.round(47 + jitter(3, 1.5));

  const coolingMode: CoolingProfile =
    phase === 'spike'
      ? 'TURBO'
      : phase === 'warning' || phase === 'cooldown'
      ? 'AUTOMÁTICO'
      : 'NORMAL';

  const fanBase = phase === 'spike' ? 3420 : phase === 'warning' ? 2480 : phase === 'cooldown' ? 2950 : 1760;
  const fan1Rpm = Math.round(fanBase + jitter(4, 45));
  const fan2Rpm = Math.round(fanBase - 65 + jitter(5, 40));
  const fanPwmPct = Math.min(100, Math.round((fan1Rpm / 3600) * 100));

  const doorFrontOpen = false;
  const doorRearOpen = false;
  const vibrationG = Number(
    ((phase === 'spike' ? 0.14 : 0.04) + Math.abs(jitter(6, 0.02))).toFixed(2)
  );
  const vibrationStatus: Severity =
    vibrationG >= 0.45 ? 'critical' : vibrationG >= 0.2 ? 'warning' : 'normal';

  const cpuTempC = Number((serverTempC + (phase === 'spike' ? 21.5 : 13.4)).toFixed(1));
  const cpuPercent = Number(
    Math.min(99.2, (phase === 'spike' ? 91.4 : phase === 'warning' ? 68.2 : 24.5) + jitter(7, 2.5)).toFixed(1)
  );
  const memPercent = Number(
    ((phase === 'spike' ? 76.8 : phase === 'warning' ? 61.4 : 44.2) + jitter(8, 1.1)).toFixed(1)
  );

  const spikeConnections: NetConnection[] = [
    {
      id: 'demo-conn-1',
      pid: 4821,
      process_name: 'zstd-backup-d',
      username: 'root',
      local_addr: '192.168.10.14:51842',
      remote_addr: '185.220.101.44',
      remote_port: 8443,
      protocol: 'TCP',
      state: 'ESTABLISHED',
      is_external: true,
      is_unusual: true,
      flag_reason: 'Exfiltración / transferencia root hacia IP externa no registrada',
    },
  ];

  const pgConn: NetConnection[] = [
    {
      id: 'demo-conn-2',
      pid: 1402,
      process_name: 'postgres',
      username: 'postgres',
      local_addr: '192.168.10.14:5432',
      remote_addr: '10.10.0.22',
      remote_port: 49210,
      protocol: 'TCP',
      state: 'ESTABLISHED',
      is_external: false,
      is_unusual: false,
    },
  ];

  const aptConn: NetConnection[] = [
    {
      id: 'demo-conn-3',
      pid: 2914,
      process_name: 'sentinel-agent',
      username: 'sentinel',
      local_addr: '192.168.10.14:44910',
      remote_addr: '151.101.66.132',
      remote_port: 443,
      protocol: 'TCP',
      state: 'ESTABLISHED',
      is_external: true,
      is_unusual: false,
      flag_reason: 'Sincronización de firmas / telemetría HTTPS',
    },
  ];

  const baseProcesses: ProcessAudit[] = [
    ...(phase === 'spike' || phase === 'warning'
      ? [
          {
            captured_at: isoNow,
            source_host: 'debian-vitalsync',
            pid: 4821,
            process_name: 'zstd-backup-d',
            command_line: '/usr/local/bin/zstd-backup-d --threads=4 --level=19 /var/lib/postgresql',
            username: 'root',
            user_uid: 0,
            privilege_level: 'root',
            is_root: true,
            working_dir: '/var/backups/sentinel',
            purpose_inferred: 'Compresión intensiva de respaldo SQL con envío remoto TLS',
            cpu_percent: Number((phase === 'spike' ? 78.6 + jitter(9, 2.4) : 44.2 + jitter(9, 2.1)).toFixed(1)),
            mem_percent: phase === 'spike' ? 28.4 : 18.2,
            io_read_mb: phase === 'spike' ? 142.6 : 64.0,
            io_write_mb: phase === 'spike' ? 98.4 : 41.2,
            net_connections: spikeConnections,
          },
        ]
      : []),
    {
      captured_at: isoNow,
      source_host: 'debian-vitalsync',
      pid: 1402,
      process_name: 'postgres',
      command_line: '/usr/lib/postgresql/16/bin/postgres -D /var/lib/postgresql/16/main',
      username: 'postgres',
      user_uid: 112,
      privilege_level: 'service',
      is_root: false,
      working_dir: '/var/lib/postgresql',
      purpose_inferred: 'Motor base de datos principal VitalSync / telemetría',
      cpu_percent: Number(((phase === 'spike' ? 14.8 : 9.6) + Math.abs(jitter(10, 1.4))).toFixed(1)),
      mem_percent: 22.8,
      io_read_mb: 18.4,
      io_write_mb: 11.2,
      net_connections: pgConn,
    },
    {
      captured_at: isoNow,
      source_host: 'debian-vitalsync',
      pid: 2914,
      process_name: 'sentinel-agent',
      command_line: '/opt/sentinel/venv/bin/python3 -m sentinel.audit_daemon',
      username: 'sentinel',
      user_uid: 998,
      privilege_level: 'service',
      is_root: false,
      working_dir: '/opt/sentinel',
      purpose_inferred: 'Recolector de auditoría de procesos y sensores Arduino UNO Q',
      cpu_percent: Number((4.8 + Math.abs(jitter(11, 0.9))).toFixed(1)),
      mem_percent: 6.4,
      io_read_mb: 2.1,
      io_write_mb: 3.8,
      net_connections: aptConn,
    },
    {
      captured_at: isoNow,
      source_host: 'debian-vitalsync',
      pid: 812,
      process_name: 'uvicorn',
      command_line: 'uvicorn app.main:app --host 0.0.0.0 --port 8443 --workers 2',
      username: 'www-data',
      user_uid: 33,
      privilege_level: 'service',
      is_root: false,
      working_dir: '/srv/sentinel-api',
      purpose_inferred: 'Servidor ASGI FastAPI de ingesta y diagnóstico IA',
      cpu_percent: Number((3.4 + Math.abs(jitter(12, 0.7))).toFixed(1)),
      mem_percent: 5.9,
      io_read_mb: 0.9,
      io_write_mb: 1.4,
      net_connections: [],
    },
    {
      captured_at: isoNow,
      source_host: 'debian-vitalsync',
      pid: 519,
      process_name: 'systemd-journald',
      command_line: '/lib/systemd/systemd-journald',
      username: 'root',
      user_uid: 0,
      privilege_level: 'root',
      is_root: true,
      working_dir: '/run/log/journal',
      purpose_inferred: 'Registro centralizado de eventos kernel y servicios Debian 13',
      cpu_percent: Number((1.9 + Math.abs(jitter(13, 0.4))).toFixed(1)),
      mem_percent: 3.1,
      io_read_mb: 0.4,
      io_write_mb: 5.2,
      net_connections: [],
    },
    {
      captured_at: isoNow,
      source_host: 'debian-vitalsync',
      pid: 1120,
      process_name: 'nginx',
      command_line: 'nginx: worker process',
      username: 'www-data',
      user_uid: 33,
      privilege_level: 'service',
      is_root: false,
      working_dir: '/etc/nginx',
      purpose_inferred: 'Proxy inverso TLS para endpoints locales Sentinel',
      cpu_percent: 1.4,
      mem_percent: 2.2,
      io_read_mb: 0.3,
      io_write_mb: 0.5,
      net_connections: [],
    },
    {
      captured_at: isoNow,
      source_host: 'debian-vitalsync',
      pid: 642,
      process_name: 'sshd',
      command_line: 'sshd: /usr/sbin/sshd -D [listener]',
      username: 'root',
      user_uid: 0,
      privilege_level: 'root',
      is_root: true,
      working_dir: '/',
      purpose_inferred: 'Servicio de administración remota SSH cifrada',
      cpu_percent: 0.6,
      mem_percent: 1.1,
      io_read_mb: 0.1,
      io_write_mb: 0.1,
      net_connections: [],
    },
    {
      captured_at: isoNow,
      source_host: 'debian-vitalsync',
      pid: 2210,
      process_name: 'chronyd',
      command_line: '/usr/sbin/chronyd -F 1',
      username: '_chrony',
      user_uid: 109,
      privilege_level: 'service',
      is_root: false,
      working_dir: '/var/lib/chrony',
      purpose_inferred: 'Sincronización NTP con respaldo de reloj hardware RTC-01',
      cpu_percent: 0.3,
      mem_percent: 0.7,
      io_read_mb: 0.0,
      io_write_mb: 0.0,
      net_connections: [],
    },
  ];

  const externalConnections: NetConnection[] = [
    ...(phase === 'spike' || phase === 'warning' ? spikeConnections : []),
    ...aptConn,
  ];

  const thermalDiagnosis =
    phase === 'spike'
      ? {
          cause_type: 'CARGA_CPU_ROOT_ANOMALA',
          summary: `El servidor superó el límite seguro (${serverTempC.toFixed(1)}°C) porque el respaldo de archivos está usando casi todo el procesador y enviando datos por internet. Los ventiladores pasaron al máximo.`,
          severity: 'critical' as Severity,
          responsible_process: 'zstd-backup-d',
          responsible_pid: 4821,
          responsible_user: 'root',
          responsible_is_root: true,
          recommendation: 'Reducir la velocidad del respaldo y verificar si el envío externo es autorizado.',
          confidence: 0.94,
          ai_explained: true,
          explained_at: isoNow,
        }
      : phase === 'warning'
      ? {
          cause_type: 'TENDENCIA_TERMICA_ASCENDENTE',
          summary: `La temperatura del servidor está subiendo (${serverTempC.toFixed(1)}°C) por el respaldo de archivos activo. Los ventiladores ya aceleraron de forma automática.`,
          severity: 'warning' as Severity,
          responsible_process: 'zstd-backup-d',
          responsible_pid: 4821,
          responsible_user: 'root',
          responsible_is_root: true,
          recommendation: 'Vigilar si llega a 42°C; el enfriamiento automático está compensando.',
          confidence: 0.87,
          ai_explained: true,
          explained_at: isoNow,
        }
      : phase === 'cooldown'
      ? {
          cause_type: 'RECUPERACION_TERMICA',
          summary: `El equipo se está enfriando correctamente (${serverTempC.toFixed(1)}°C). Los ventiladores siguen altos para volver a temperatura normal.`,
          severity: 'warning' as Severity,
          responsible_process: 'postgres',
          responsible_pid: 1402,
          responsible_user: 'postgres',
          responsible_is_root: false,
          recommendation: 'Esperar a que baje por debajo de 35°C.',
          confidence: 0.91,
          ai_explained: true,
          explained_at: isoNow,
        }
      : {
          cause_type: 'OPERACION_NORMAL',
          summary: `El servidor está fresco (${serverTempC.toFixed(1)}°C), las puertas están cerradas y todos los programas trabajan con normalidad.`,
          severity: 'normal' as Severity,
          responsible_process: null,
          responsible_pid: null,
          responsible_user: null,
          responsible_is_root: false,
          recommendation: 'Sin acciones necesarias. Vigilancia automática activa.',
          confidence: 0.98,
          ai_explained: false,
          explained_at: null,
        };

  const tMinus = (sec: number) => new Date(now.getTime() - sec * 1000).toISOString();

  const recentEvents: SecurityEvent[] = [
    ...(phase === 'spike'
      ? [
          {
            id: `demo-crit-spike-${Math.floor(tick / 20)}`,
            timestamp: tMinus(4),
            severity: 'critical' as Severity,
            risk_score: 92,
            title: 'Temperatura muy alta en el servidor',
            description: `El servidor llegó a ${serverTempC.toFixed(1)}°C por un respaldo muy exigente con permisos de administrador.`,
            source: 'TEMP-01 / AI-ENGINE',
            root_cause_analysis: {
              summary: 'El programa de respaldo saturó el procesador mientras enviaba archivos hacia internet.',
              details: [
                { label: 'PROGRAMA', value: 'zstd-backup-d (PID 4821)' },
                { label: 'PERMISOS', value: 'Administrador (root)' },
                { label: 'ACCIÓN', value: 'Ventiladores al máximo (TURBO)' },
              ],
            },
          },
        ]
      : []),
    ...(phase === 'warning' || phase === 'spike'
      ? [
          {
            id: `demo-warn-net-${Math.floor(tick / 20)}`,
            timestamp: tMinus(19),
            severity: 'warning' as Severity,
            risk_score: 68,
            title: 'Conexión saliente hacia internet sin reconocer',
            description: 'El respaldo de archivos envió datos a una dirección externa (185.220.101.44).',
            source: 'NET-AUDIT',
            root_cause_analysis: {
              summary: 'El destino de internet no está en la lista de servidores conocidos.',
              details: [
                { label: 'DESTINO', value: '185.220.101.44:8443' },
                { label: 'DISCO', value: '142.6 MB/s de lectura' },
              ],
            },
          },
        ]
      : []),
    {
      id: 'demo-warn-fan-ramp',
      timestamp: tMinus(75),
      severity: 'warning',
      risk_score: 46,
      title: 'El servidor empezó a calentarse',
      description: 'Superó los 35°C; los ventiladores subieron su velocidad automáticamente.',
      source: 'COOLING-CTRL',
      root_cause_analysis: {
        summary: 'Mayor actividad de la base de datos y respaldo programado.',
        details: [
          { label: 'VENTILACIÓN', value: 'Subió a 2480 RPM' },
          { label: 'SALA', value: `${ambientTempC.toFixed(1)}°C / ${ambientHumidityPct}% humedad` },
        ],
      },
    },
    {
      id: 'demo-ok-audit-sync',
      timestamp: tMinus(210),
      severity: 'normal',
      risk_score: 14,
      title: 'Seguridad física comprobada',
      description: 'Puertas frontal y trasera cerradas; sin golpes ni movimientos en el gabinete.',
      source: 'PHYSICAL-SEC',
      root_cause_analysis: {
        summary: 'Revisión periódica de puertas y estabilidad completada sin novedades.',
        details: [
          { label: 'PUERTAS', value: 'Todas cerradas' },
          { label: 'MOVIMIENTO', value: `${vibrationG.toFixed(2)} g (estable)` },
        ],
      },
    },
    {
      id: 'demo-ok-rtc-sync',
      timestamp: tMinus(480),
      severity: 'normal',
      risk_score: 8,
      title: 'Hora del sistema sincronizada',
      description: 'El reloj interno del equipo está exacto y sincronizado con la red.',
      source: 'RTC-01',
      root_cause_analysis: {
        summary: 'Hora validada para registrar correctamente la secuencia de avisos.',
        details: [{ label: 'PRECISIÓN', value: '+4.2 ms' }],
      },
    },
  ];

  const sensors: SensorStatusItem[] = [
    {
      sensor_id: 'TEMP-01',
      model: 'DS18B20',
      label: 'Temp. Servidor',
      category: 'Térmico',
      value: serverTempC,
      unit: '°C',
      display_value: `${serverTempC.toFixed(1)} °C`,
      status: serverTempC >= 42 ? 'critical' : serverTempC >= 35 ? 'warning' : 'ok',
      source: '1-Wire',
    },
    {
      sensor_id: 'DHT11-01',
      model: 'DHT11',
      label: 'Ambiente / Hum.',
      category: 'Clima',
      value: ambientTempC,
      unit: '°C / %',
      display_value: `${ambientTempC.toFixed(1)}°C · ${ambientHumidityPct}%`,
      status: 'ok',
      source: 'GPIO',
    },
    {
      sensor_id: 'FAN-01',
      model: 'PWM Tach',
      label: 'Ventilador In',
      category: 'Refrig.',
      value: fan1Rpm,
      unit: 'RPM',
      display_value: `${fan1Rpm} RPM`,
      status: 'ok',
      source: 'PWM0',
    },
    {
      sensor_id: 'FAN-02',
      model: 'PWM Tach',
      label: 'Ventilador Out',
      category: 'Refrig.',
      value: fan2Rpm,
      unit: 'RPM',
      display_value: `${fan2Rpm} RPM`,
      status: 'ok',
      source: 'PWM1',
    },
    {
      sensor_id: 'REED-01',
      model: 'Reed Mag',
      label: 'Puerta Frontal',
      category: 'Física',
      value: 0,
      unit: '',
      display_value: 'CERRADA',
      status: 'ok',
      source: 'DI0',
    },
    {
      sensor_id: 'REED-02',
      model: 'Reed Mag',
      label: 'Puerta Trasera',
      category: 'Física',
      value: 0,
      unit: '',
      display_value: 'CERRADA',
      status: 'ok',
      source: 'DI1',
    },
    {
      sensor_id: 'MPU6050-01',
      model: 'MPU-6050',
      label: 'Vibración IMU',
      category: 'Física',
      value: vibrationG,
      unit: 'g',
      display_value: `${vibrationG.toFixed(2)} g`,
      status: vibrationStatus === 'normal' ? 'ok' : vibrationStatus,
      source: 'I2C',
    },
    {
      sensor_id: 'RTC-01',
      model: 'DS3231',
      label: 'Reloj Hardware',
      category: 'Sistema',
      value: 1,
      unit: '',
      display_value: rtcStr,
      status: 'ok',
      source: 'I2C',
    },
    {
      sensor_id: 'INA219-01',
      model: 'INA219',
      label: 'Bus DC 12V',
      category: 'Energía',
      value: 12.06,
      unit: 'V',
      display_value: `${(12.06 + jitter(14, 0.04)).toFixed(2)} V`,
      status: 'ok',
      source: 'I2C',
    },
    {
      sensor_id: 'MQ2-01',
      model: 'MQ-2',
      label: 'Humo / Gas',
      category: 'Seguridad',
      value: 19,
      unit: 'ppm',
      display_value: `${Math.round(19 + Math.abs(jitter(15, 3)))} ppm`,
      status: 'ok',
      source: 'ADC0',
    },
    {
      sensor_id: 'LDR-01',
      model: 'LDR / Fotoc.',
      label: 'Luz Gabinete',
      category: 'Física',
      value: 3,
      unit: 'lx',
      display_value: '3 lx',
      status: 'ok',
      source: 'ADC1',
    },
  ];

  const globalRiskLevel: Severity =
    phase === 'spike' ? 'critical' : phase === 'warning' || phase === 'cooldown' ? 'warning' : 'normal';
  const globalRiskScore = phase === 'spike' ? 92 : phase === 'warning' ? 58 : phase === 'cooldown' ? 41 : 12;

  return {
    source_host: 'debian-vitalsync',
    rtc_time: rtcStr,
    updated_at: isoNow,
    cooling_mode: coolingMode,
    global_risk_level: globalRiskLevel,
    global_risk_score: globalRiskScore,
    server_temp_c: serverTempC,
    server_temp_delta_c: serverTempDeltaC,
    threshold_warn_c: 35,
    threshold_crit_c: 42,
    threshold_max_c: 45,
    ambient_temp_c: ambientTempC,
    ambient_humidity_pct: ambientHumidityPct,
    fan1_rpm: fan1Rpm,
    fan2_rpm: fan2Rpm,
    fan_pwm_pct: fanPwmPct,
    door_front_open: doorFrontOpen,
    door_rear_open: doorRearOpen,
    vibration_g: vibrationG,
    vibration_axes: {
      x: Number((0.01 + jitter(16, 0.02)).toFixed(2)),
      y: Number((-0.02 + jitter(17, 0.02)).toFixed(2)),
      z: Number((0.99 + jitter(18, 0.01)).toFixed(2)),
    },
    vibration_status: vibrationStatus,
    host_telemetry: {
      hostname: 'debian-vitalsync',
      cpu_temp_c: cpuTempC,
      cpu_percent: cpuPercent,
      mem_percent: memPercent,
      load_avg_1m: phase === 'spike' ? 3.84 : phase === 'warning' ? 1.92 : 0.48,
      uptime_human: '18d 11h',
    },
    thermal_diagnosis: thermalDiagnosis,
    top_processes: baseProcesses,
    external_connections: externalConnections,
    recent_events: recentEvents,
    sensors,
  };
}
