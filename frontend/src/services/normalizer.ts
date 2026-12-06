import type {
  CoolingProfile,
  DashboardSnapshot,
  HostTelemetry,
  NetConnection,
  ProcessAudit,
  RootCauseFormatted,
  SecurityEvent,
  SensorStatusItem,
  Severity,
  ThermalDiagnosis,
} from '../types/sentinel';

type AnyRecord = Record<string, unknown>;

function isRecord(v: unknown): v is AnyRecord {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function asNumber(v: unknown, fallback: number): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const parsed = Number(v);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function asNullableNumber(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const parsed = Number(v);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function asString(v: unknown, fallback = ''): string {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return fallback;
}

function asBoolean(v: unknown, fallback = false): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') {
    const low = v.trim().toLowerCase();
    if (['true', '1', 'open', 'abierta', 'abierto', 'yes', 'alert'].includes(low)) return true;
    if (['false', '0', 'closed', 'cerrada', 'cerrado', 'no', 'ok'].includes(low)) return false;
  }
  return fallback;
}

export function normalizeSeverity(v: unknown): Severity {
  const s = asString(v, 'normal').toLowerCase();
  if (
    s.includes('crit') ||
    s.includes('high') ||
    s.includes('danger') ||
    s.includes('error') ||
    s.includes('emerg') ||
    s.includes('fatal')
  ) {
    return 'critical';
  }
  if (s.includes('warn') || s.includes('med') || s.includes('elev') || s.includes('alert')) {
    return 'warning';
  }
  return 'normal';
}

export function normalizeCoolingMode(v: unknown): CoolingProfile {
  const s = asString(v, 'automatic').toLowerCase();
  if (s.includes('turbo') || s.includes('max') || s.includes('boost')) return 'TURBO';
  if (s.includes('eco') || s.includes('quiet') || s.includes('low')) return 'ECO';
  if (s.includes('norm') || s.includes('balan') || s.includes('std')) return 'NORMAL';
  return 'AUTOMÁTICO';
}

function isPrivateIp(addr: string): boolean {
  const clean = addr.replace(/^\[|\]$/g, '').split(':')[0];
  if (!clean || clean === '*' || clean === '0.0.0.0' || clean === '::' || clean === 'localhost') {
    return true;
  }
  if (clean.startsWith('127.') || clean.startsWith('10.') || clean.startsWith('192.168.')) {
    return true;
  }
  if (clean.startsWith('172.')) {
    const second = Number(clean.split('.')[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd') || clean === '::1') {
    return true;
  }
  return false;
}

function normalizeRootCause(raw: unknown): RootCauseFormatted | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (isRecord(parsed)) return normalizeRootCause(parsed);
    } catch {
      return { summary: trimmed, details: [] };
    }
    return { summary: trimmed, details: [] };
  }
  if (isRecord(raw)) {
    const summary = asString(
      raw.summary ?? raw.cause ?? raw.explanation ?? raw.reason ?? raw.verdict ?? raw.diagnosis,
      ''
    );
    const details: Array<{ label: string; value: string }> = [];
    const skipKeys = new Set(['summary', 'cause', 'explanation', 'reason', 'verdict', 'diagnosis']);
    for (const [k, val] of Object.entries(raw)) {
      if (skipKeys.has(k) || val === null || val === undefined || val === '') continue;
      const formattedVal =
        typeof val === 'object' ? JSON.stringify(val) : String(val);
      details.push({
        label: k.replace(/_/g, ' ').toUpperCase(),
        value: formattedVal,
      });
      if (details.length >= 4) break;
    }
    if (!summary && details.length === 0) return null;
    return {
      summary: summary || details.map((d) => `${d.label}: ${d.value}`).join(' · '),
      details,
    };
  }
  return null;
}

function extractSensorLookup(raw: AnyRecord): Map<string, AnyRecord> {
  const map = new Map<string, AnyRecord>();
  const addEntry = (id: string, entry: AnyRecord) => {
    if (!id) return;
    map.set(id.toUpperCase(), entry);
  };

  const containers = [raw.sensors, raw.devices, raw.readings, raw.hardware, raw.telemetry];
  for (const container of containers) {
    if (Array.isArray(container)) {
      for (const item of container) {
        if (!isRecord(item)) continue;
        const id = asString(item.sensor_id ?? item.device_id ?? item.id ?? item.name, '');
        if (id) addEntry(id, item);
      }
    } else if (isRecord(container)) {
      for (const [key, val] of Object.entries(container)) {
        if (isRecord(val)) {
          addEntry(key, val);
        } else if (typeof val === 'number' || typeof val === 'string' || typeof val === 'boolean') {
          addEntry(key, { value: val });
        }
      }
    }
  }
  return map;
}

function readSensorNumber(
  map: Map<string, AnyRecord>,
  ids: string[],
  fallback: number,
  subField?: string
): number {
  for (const id of ids) {
    const rec = map.get(id.toUpperCase());
    if (!rec) continue;
    const candidate = subField
      ? rec[subField]
      : rec.value ?? rec.value_numeric ?? rec.reading ?? rec.temperature_c ?? rec.rpm;
    const num = asNullableNumber(candidate);
    if (num !== null) return num;
  }
  return fallback;
}

function readSensorBool(map: Map<string, AnyRecord>, ids: string[], fallback: boolean): boolean {
  for (const id of ids) {
    const rec = map.get(id.toUpperCase());
    if (!rec) continue;
    const candidate = rec.is_open ?? rec.open ?? rec.state ?? rec.value ?? rec.value_numeric ?? rec.status;
    if (candidate !== undefined && candidate !== null) {
      return asBoolean(candidate, fallback);
    }
  }
  return fallback;
}

function normalizeProcesses(rawList: unknown, sourceHost: string): ProcessAudit[] {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .filter(isRecord)
    .map((p): ProcessAudit => {
      const pid = Math.round(asNumber(p.pid, 0));
      const processName = asString(p.process_name ?? p.name, 'unknown');
      const username = asString(p.username ?? p.user, 'nobody');
      const userUid = Math.round(asNumber(p.user_uid ?? p.uid, username === 'root' ? 0 : 1000));
      const privilegeLevel = asString(
        p.privilege_level,
        userUid === 0 || username === 'root' ? 'root' : 'user'
      );
      const isRoot =
        userUid === 0 ||
        username.toLowerCase() === 'root' ||
        privilegeLevel.toLowerCase() === 'root' ||
        privilegeLevel.toLowerCase() === 'privileged';

      const rawConns = Array.isArray(p.net_connections) ? p.net_connections : [];
      const netConnections: NetConnection[] = rawConns
        .filter(isRecord)
        .map((c, idx): NetConnection => {
          const remoteAddr = asString(
            c.remote_addr ?? c.raddr ?? c.remote_ip ?? c.dst_ip ?? c.peer,
            ''
          );
          const remotePort = asNullableNumber(c.remote_port ?? c.rport ?? c.dst_port);
          const localAddr = asString(c.local_addr ?? c.laddr ?? c.local_ip, '0.0.0.0');
          const protocol = asString(c.protocol ?? c.proto ?? c.type, 'TCP').toUpperCase();
          const state = asString(c.state ?? c.status, 'ESTABLISHED').toUpperCase();
          const external =
            c.is_external !== undefined
              ? asBoolean(c.is_external)
              : remoteAddr !== '' && !isPrivateIp(remoteAddr);
          const unusual =
            c.is_unusual !== undefined
              ? asBoolean(c.is_unusual)
              : external && (isRoot || (remotePort !== null && ![80, 443, 53, 123].includes(remotePort)));
          return {
            id: `${pid}-${remoteAddr}-${remotePort ?? idx}-${idx}`,
            pid,
            process_name: processName,
            username,
            local_addr: localAddr,
            remote_addr: remoteAddr || '—',
            remote_port: remotePort,
            protocol,
            state,
            is_external: external,
            is_unusual: unusual,
            flag_reason: asString(
              c.reason ?? c.flag_reason,
              unusual
                ? isRoot
                  ? 'Proceso root con tráfico externo'
                  : 'Puerto externo no estándar'
                : external
                ? 'Conexión saliente externa'
                : undefined
            ),
          };
        })
        .filter((c) => c.remote_addr !== '—');

      return {
        captured_at: asString(p.captured_at, new Date().toISOString()),
        source_host: asString(p.source_host, sourceHost),
        pid,
        process_name: processName,
        command_line: p.command_line ? asString(p.command_line) : null,
        username,
        user_uid: userUid,
        privilege_level: privilegeLevel,
        is_root: isRoot,
        working_dir: p.working_dir ? asString(p.working_dir) : null,
        purpose_inferred: p.purpose_inferred ? asString(p.purpose_inferred) : null,
        cpu_percent: asNumber(p.cpu_percent ?? p.cpu, 0),
        mem_percent: asNumber(p.mem_percent ?? p.mem ?? p.memory_percent, 0),
        io_read_mb: asNumber(p.io_read_mb, 0),
        io_write_mb: asNumber(p.io_write_mb, 0),
        net_connections: netConnections,
      };
    })
    .sort((a, b) => b.cpu_percent - a.cpu_percent);
}

function normalizeEvents(rawEvents: unknown): SecurityEvent[] {
  if (!Array.isArray(rawEvents)) return [];
  return rawEvents
    .filter(isRecord)
    .map((e, idx): SecurityEvent => {
      const riskScore = Math.round(asNumber(e.risk_score ?? e.score, 0));
      let severity = normalizeSeverity(e.severity ?? e.level ?? e.status);
      if (severity === 'normal' && riskScore >= 75) severity = 'critical';
      else if (severity === 'normal' && riskScore >= 40) severity = 'warning';

      const id = asString(e.id ?? e.event_id, `evt-${idx}-${asString(e.timestamp ?? e.created_at, '0')}`);
      const title = asString(e.title ?? e.event_type ?? e.type ?? e.category, 'Evento del sistema');
      const description = asString(
        e.description ?? e.message ?? e.summary ?? e.detail,
        title
      );

      return {
        id,
        timestamp: asString(e.timestamp ?? e.created_at ?? e.occurred_at, new Date().toISOString()),
        severity,
        risk_score: riskScore,
        title,
        description,
        source: asString(e.source ?? e.sensor_id ?? e.device_id ?? e.component, 'SENTINEL'),
        root_cause_analysis: normalizeRootCause(e.root_cause_analysis ?? e.rca),
      };
    });
}

function buildDefaultSensors(
  map: Map<string, AnyRecord>,
  vals: {
    serverTemp: number;
    ambientTemp: number;
    humidity: number;
    fan1: number;
    fan2: number;
    doorFrontOpen: boolean;
    doorRearOpen: boolean;
    vibrationG: number;
    rtcTime: string | null;
  }
): SensorStatusItem[] {
  const fromMapStatus = (id: string, fallback: SensorStatusItem['status']): SensorStatusItem['status'] => {
    const rec = map.get(id);
    if (!rec) return fallback;
    const rawS = asString(rec.status ?? rec.quality, 'ok').toLowerCase();
    if (rawS.includes('off') || rawS.includes('err') || rawS.includes('fail') || rawS.includes('invalid')) {
      return 'offline';
    }
    if (rawS.includes('crit') || rawS.includes('alarm')) return 'critical';
    if (rawS.includes('warn')) return 'warning';
    return fallback;
  };

  const tempStatus: SensorStatusItem['status'] =
    vals.serverTemp >= 42 ? 'critical' : vals.serverTemp >= 35 ? 'warning' : 'ok';
  const vibStatus: SensorStatusItem['status'] =
    vals.vibrationG >= 0.45 ? 'critical' : vals.vibrationG >= 0.2 ? 'warning' : 'ok';

  const voltage = readSensorNumber(map, ['INA219-01', 'POWER-01', 'VOLT-01'], 12.04, 'voltage_v');
  const gasPpm = readSensorNumber(map, ['MQ2-01', 'GAS-01', 'SMOKE-01'], 18);
  const lightLux = readSensorNumber(map, ['LDR-01', 'LIGHT-01', 'PIR-01'], 4);

  return [
    {
      sensor_id: 'TEMP-01',
      model: 'DS18B20',
      label: 'Temp. Servidor',
      category: 'Térmico',
      value: vals.serverTemp,
      unit: '°C',
      display_value: `${vals.serverTemp.toFixed(1)} °C`,
      status: fromMapStatus('TEMP-01', tempStatus),
      source: '1-Wire',
    },
    {
      sensor_id: 'DHT11-01',
      model: 'DHT11',
      label: 'Ambiente / Hum.',
      category: 'Clima',
      value: vals.ambientTemp,
      unit: '°C / %',
      display_value: `${vals.ambientTemp.toFixed(1)}°C · ${Math.round(vals.humidity)}%`,
      status: fromMapStatus('DHT11-01', vals.ambientTemp >= 30 || vals.humidity >= 75 ? 'warning' : 'ok'),
      source: 'GPIO',
    },
    {
      sensor_id: 'FAN-01',
      model: 'PWM Tach',
      label: 'Ventilador In',
      category: 'Refrig.',
      value: vals.fan1,
      unit: 'RPM',
      display_value: `${Math.round(vals.fan1)} RPM`,
      status: fromMapStatus('FAN-01', vals.fan1 < 500 ? 'critical' : 'ok'),
      source: 'PWM0',
    },
    {
      sensor_id: 'FAN-02',
      model: 'PWM Tach',
      label: 'Ventilador Out',
      category: 'Refrig.',
      value: vals.fan2,
      unit: 'RPM',
      display_value: `${Math.round(vals.fan2)} RPM`,
      status: fromMapStatus('FAN-02', vals.fan2 < 500 ? 'critical' : 'ok'),
      source: 'PWM1',
    },
    {
      sensor_id: 'REED-01',
      model: 'Reed Mag',
      label: 'Puerta Frontal',
      category: 'Física',
      value: vals.doorFrontOpen ? 1 : 0,
      unit: '',
      display_value: vals.doorFrontOpen ? 'ABIERTA' : 'CERRADA',
      status: vals.doorFrontOpen ? 'critical' : fromMapStatus('REED-01', 'ok'),
      source: 'DI0',
    },
    {
      sensor_id: 'REED-02',
      model: 'Reed Mag',
      label: 'Puerta Trasera',
      category: 'Física',
      value: vals.doorRearOpen ? 1 : 0,
      unit: '',
      display_value: vals.doorRearOpen ? 'ABIERTA' : 'CERRADA',
      status: vals.doorRearOpen ? 'critical' : fromMapStatus('REED-02', 'ok'),
      source: 'DI1',
    },
    {
      sensor_id: 'MPU6050-01',
      model: 'MPU-6050',
      label: 'Vibración IMU',
      category: 'Física',
      value: vals.vibrationG,
      unit: 'g',
      display_value: `${vals.vibrationG.toFixed(2)} g`,
      status: fromMapStatus('MPU6050-01', vibStatus),
      source: 'I2C',
    },
    {
      sensor_id: 'RTC-01',
      model: 'DS3231',
      label: 'Reloj Hardware',
      category: 'Sistema',
      value: 1,
      unit: '',
      display_value: vals.rtcTime ? vals.rtcTime.slice(0, 8) : 'SYNC OK',
      status: fromMapStatus('RTC-01', 'ok'),
      source: 'I2C',
    },
    {
      sensor_id: 'INA219-01',
      model: 'INA219',
      label: 'Bus DC 12V',
      category: 'Energía',
      value: voltage,
      unit: 'V',
      display_value: `${voltage.toFixed(2)} V`,
      status: fromMapStatus('INA219-01', voltage < 11.2 || voltage > 12.8 ? 'warning' : 'ok'),
      source: 'I2C',
    },
    {
      sensor_id: 'MQ2-01',
      model: 'MQ-2',
      label: 'Humo / Gas',
      category: 'Seguridad',
      value: gasPpm,
      unit: 'ppm',
      display_value: `${Math.round(gasPpm)} ppm`,
      status: fromMapStatus('MQ2-01', gasPpm >= 200 ? 'critical' : gasPpm >= 100 ? 'warning' : 'ok'),
      source: 'ADC0',
    },
    {
      sensor_id: 'LDR-01',
      model: 'LDR / Fotoc.',
      label: 'Luz Gabinete',
      category: 'Física',
      value: lightLux,
      unit: 'lx',
      display_value: `${Math.round(lightLux)} lx`,
      status: fromMapStatus('LDR-01', lightLux > 80 ? 'warning' : 'ok'),
      source: 'ADC1',
    },
  ];
}

export function normalizeExplainTemperature(
  raw: unknown,
  current: ThermalDiagnosis
): ThermalDiagnosis {
  if (!isRecord(raw)) return current;

  const diag = isRecord(raw.thermal_diagnosis)
    ? raw.thermal_diagnosis
    : isRecord(raw.diagnosis)
    ? raw.diagnosis
    : raw;

  const causeType = asString(
    diag.cause_type ?? diag.cause ?? diag.classification,
    current.cause_type
  );
  const summary = asString(
    diag.summary ?? diag.explanation ?? diag.verdict ?? diag.message,
    current.summary
  );

  const culprit = isRecord(diag.culprit_process)
    ? diag.culprit_process
    : isRecord(diag.responsible_process)
    ? diag.responsible_process
    : isRecord(diag.top_process)
    ? diag.top_process
    : null;

  const procName = culprit
    ? asString(culprit.process_name ?? culprit.name, '')
    : asString(diag.responsible_process ?? diag.culprit_name ?? diag.process_name, '');
  const procPid = culprit
    ? asNullableNumber(culprit.pid)
    : asNullableNumber(diag.responsible_pid ?? diag.pid);
  const procUser = culprit
    ? asString(culprit.username ?? culprit.user, '')
    : asString(diag.responsible_user ?? diag.username, '');
  const procIsRoot =
    procUser.toLowerCase() === 'root' ||
    asBoolean(culprit?.is_root ?? diag.responsible_is_root, false) ||
    asString(culprit?.privilege_level, '').toLowerCase() === 'root';

  let severity: Severity = normalizeSeverity(diag.severity ?? diag.risk_level ?? current.severity);
  if (causeType !== 'OPERACION_NORMAL' && severity === 'normal') {
    severity = 'warning';
  }

  return {
    cause_type: causeType || 'ANOMALIA_TERMICA',
    summary: summary || current.summary,
    severity,
    responsible_process: procName || current.responsible_process,
    responsible_pid: procPid ?? current.responsible_pid,
    responsible_user: procUser || current.responsible_user,
    responsible_is_root: procName ? procIsRoot : current.responsible_is_root,
    recommendation: asString(
      diag.recommendation ?? diag.suggested_action ?? diag.action,
      current.recommendation ?? ''
    ) || null,
    confidence: asNullableNumber(diag.confidence ?? diag.confidence_score) ?? current.confidence,
    ai_explained: true,
    explained_at: new Date().toISOString(),
  };
}

export function normalizeDashboardResponse(
  raw: unknown,
  defaultHost: string,
  prevTempC?: number
): DashboardSnapshot {
  const data = isRecord(raw) ? raw : {};
  const sensorMap = extractSensorLookup(data);
  const sourceHost = asString(
    data.source_host ?? (isRecord(data.host_telemetry) ? data.host_telemetry.hostname : undefined),
    defaultHost
  );

  // TEMP-01
  const serverTempC = readSensorNumber(
    sensorMap,
    ['TEMP-01', 'DS18B20', 'SERVER_TEMP'],
    asNumber(data.server_temp_c ?? data.temperature_c, 32.5)
  );
  const serverTempDeltaC =
    prevTempC !== undefined ? Number((serverTempC - prevTempC).toFixed(2)) : 0;

  // DHT11-01
  const dhtRec = sensorMap.get('DHT11-01');
  const ambientTempC = asNumber(
    dhtRec?.temperature_c ?? dhtRec?.temp_c ?? data.ambient_temp_c,
    readSensorNumber(sensorMap, ['DHT11-01-TEMP', 'DHT11-01', 'AMBIENT_TEMP'], 23.4)
  );
  const ambientHumidityPct = asNumber(
    dhtRec?.humidity_pct ?? dhtRec?.humidity ?? data.ambient_humidity_pct,
    readSensorNumber(sensorMap, ['DHT11-01-HUM', 'HUM-01', 'HUMIDITY'], 46)
  );

  // FAN-01 & FAN-02
  const fan1Rpm = readSensorNumber(sensorMap, ['FAN-01', 'FAN1'], asNumber(data.fan1_rpm, 1850));
  const fan2Rpm = readSensorNumber(sensorMap, ['FAN-02', 'FAN2'], asNumber(data.fan2_rpm, 1790));
  const fanPwmPct = Math.min(100, Math.max(0, Math.round(asNumber(data.fan_pwm_pct, ((fan1Rpm + fan2Rpm) / 2 / 3600) * 100))));

  // REED-01 & REED-02
  const doorFrontOpen = readSensorBool(sensorMap, ['REED-01', 'DOOR-01'], asBoolean(data.door_front_open, false));
  const doorRearOpen = readSensorBool(sensorMap, ['REED-02', 'DOOR-02'], asBoolean(data.door_rear_open, false));

  // MPU6050-01
  const mpuRec = sensorMap.get('MPU6050-01');
  const vibrationG = readSensorNumber(sensorMap, ['MPU6050-01', 'VIB-01'], asNumber(data.vibration_g, 0.03));
  const vibrationAxes = {
    x: asNumber(mpuRec?.x ?? mpuRec?.ax, 0.01),
    y: asNumber(mpuRec?.y ?? mpuRec?.ay, -0.02),
    z: asNumber(mpuRec?.z ?? mpuRec?.az, 0.99),
  };
  const vibrationStatus: Severity =
    vibrationG >= 0.45 ? 'critical' : vibrationG >= 0.2 ? 'warning' : 'normal';

  // Cooling profile
  const coolingRaw = isRecord(data.cooling)
    ? data.cooling.mode
    : data.cooling_mode ?? data.cooling_profile;
  const coolingMode = normalizeCoolingMode(coolingRaw);

  // Host telemetry
  const rawHost = isRecord(data.host_telemetry) ? data.host_telemetry : {};
  const hostTelemetry: HostTelemetry = {
    hostname: asString(rawHost.hostname ?? rawHost.source_host, sourceHost),
    cpu_temp_c: asNumber(rawHost.cpu_temp_c ?? rawHost.cpu_temperature_c, Number((serverTempC + 11.2).toFixed(1))),
    cpu_percent: asNumber(rawHost.cpu_percent ?? rawHost.cpu_usage_pct, 24.0),
    mem_percent: asNumber(rawHost.mem_percent ?? rawHost.memory_percent ?? rawHost.ram_percent, 41.5),
    load_avg_1m: asNumber(rawHost.load_avg_1m ?? rawHost.load_1m, 0.65),
    uptime_human: asString(rawHost.uptime_human ?? rawHost.uptime, '14d 06h'),
  };

  // Processes & connections
  const topProcesses = normalizeProcesses(data.top_processes ?? data.processes, sourceHost);
  const externalConnections: NetConnection[] = [];
  for (const proc of topProcesses) {
    for (const conn of proc.net_connections) {
      if (conn.is_external || conn.is_unusual) {
        externalConnections.push(conn);
      }
    }
  }
  if (Array.isArray(data.external_connections)) {
    for (const item of data.external_connections) {
      if (!isRecord(item)) continue;
      externalConnections.push({
        id: `ext-${externalConnections.length}`,
        pid: Math.round(asNumber(item.pid, 0)),
        process_name: asString(item.process_name ?? item.process, 'unknown'),
        username: asString(item.username ?? item.user, 'unknown'),
        local_addr: asString(item.local_addr, '0.0.0.0'),
        remote_addr: asString(item.remote_addr ?? item.ip, '0.0.0.0'),
        remote_port: asNullableNumber(item.remote_port ?? item.port),
        protocol: asString(item.protocol, 'TCP').toUpperCase(),
        state: asString(item.state, 'ESTABLISHED').toUpperCase(),
        is_external: true,
        is_unusual: asBoolean(item.is_unusual, true),
        flag_reason: asString(item.reason ?? item.flag_reason, 'Tráfico externo detectado'),
      });
    }
  }
  externalConnections.sort((a, b) => Number(b.is_unusual) - Number(a.is_unusual));

  // Thermal diagnosis
  const rawDiag = isRecord(data.thermal_diagnosis) ? data.thermal_diagnosis : {};
  const causeType = asString(rawDiag.cause_type, serverTempC >= 42 ? 'ANOMALIA_TERMICA' : 'OPERACION_NORMAL');
  const diagSeverity: Severity =
    serverTempC >= 42
      ? 'critical'
      : causeType !== 'OPERACION_NORMAL' || serverTempC >= 35
      ? normalizeSeverity(rawDiag.severity ?? 'warning')
      : 'normal';

  const topCulprit = causeType !== 'OPERACION_NORMAL' && topProcesses.length > 0 ? topProcesses[0] : null;
  const thermalDiagnosis: ThermalDiagnosis = {
    cause_type: causeType,
    summary: asString(
      rawDiag.summary,
      causeType === 'OPERACION_NORMAL'
        ? 'El servidor está fresco, las puertas están cerradas y todo funciona con normalidad.'
        : 'Se detectó un calentamiento inusual. Analizando qué programa está exigiendo al servidor...'
    ),
    severity: diagSeverity,
    responsible_process:
      asString(rawDiag.responsible_process ?? rawDiag.process_name, '') ||
      (topCulprit ? topCulprit.process_name : null),
    responsible_pid:
      asNullableNumber(rawDiag.responsible_pid ?? rawDiag.pid) ?? (topCulprit ? topCulprit.pid : null),
    responsible_user:
      asString(rawDiag.responsible_user ?? rawDiag.username, '') ||
      (topCulprit ? topCulprit.username : null),
    responsible_is_root:
      rawDiag.responsible_is_root !== undefined
        ? asBoolean(rawDiag.responsible_is_root)
        : topCulprit
        ? topCulprit.is_root
        : false,
    recommendation: asString(rawDiag.recommendation ?? rawDiag.suggested_action, '') || null,
    confidence: asNullableNumber(rawDiag.confidence),
    ai_explained: asBoolean(rawDiag.ai_explained, false),
    explained_at: rawDiag.explained_at ? asString(rawDiag.explained_at) : null,
  };

  // Events
  const recentEvents = normalizeEvents(data.recent_events ?? data.events ?? data.alerts);

  // RTC time
  const rtcRec = sensorMap.get('RTC-01');
  const rtcTime = asString(
    data.rtc_time ?? rtcRec?.time ?? rtcRec?.value_str ?? rtcRec?.timestamp,
    ''
  ) || null;

  // Sensors (11 registered)
  const sensors = buildDefaultSensors(sensorMap, {
    serverTemp: serverTempC,
    ambientTemp: ambientTempC,
    humidity: ambientHumidityPct,
    fan1: fan1Rpm,
    fan2: fan2Rpm,
    doorFrontOpen,
    doorRearOpen,
    vibrationG,
    rtcTime,
  });

  // Global risk evaluation
  const hasCriticalEvent = recentEvents.some((e) => e.severity === 'critical');
  const maxEventRisk = recentEvents.reduce((acc, e) => Math.max(acc, e.risk_score), 0);
  let globalRiskLevel = normalizeSeverity(data.global_risk_level ?? data.risk_level ?? data.overall_status);
  if (
    serverTempC >= 42 ||
    doorFrontOpen ||
    doorRearOpen ||
    vibrationStatus === 'critical' ||
    hasCriticalEvent
  ) {
    globalRiskLevel = 'critical';
  } else if (
    globalRiskLevel === 'normal' &&
    (serverTempC >= 35 || causeType !== 'OPERACION_NORMAL' || vibrationStatus === 'warning')
  ) {
    globalRiskLevel = 'warning';
  }

  const globalRiskScore = Math.round(
    asNumber(
      data.global_risk_score ?? data.risk_score,
      Math.max(
        maxEventRisk,
        globalRiskLevel === 'critical' ? 88 : globalRiskLevel === 'warning' ? 52 : 12
      )
    )
  );

  return {
    source_host: sourceHost,
    rtc_time: rtcTime,
    updated_at: asString(data.timestamp ?? data.updated_at, new Date().toISOString()),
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
    fan1_rpm: Math.round(fan1Rpm),
    fan2_rpm: Math.round(fan2Rpm),
    fan_pwm_pct: fanPwmPct,
    door_front_open: doorFrontOpen,
    door_rear_open: doorRearOpen,
    vibration_g: vibrationG,
    vibration_axes: vibrationAxes,
    vibration_status: vibrationStatus,
    host_telemetry: hostTelemetry,
    thermal_diagnosis: thermalDiagnosis,
    top_processes: topProcesses,
    external_connections: externalConnections,
    recent_events: recentEvents,
    sensors,
  };
}
