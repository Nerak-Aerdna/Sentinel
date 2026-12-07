export type Severity = 'normal' | 'warning' | 'critical';

export type CoolingProfile = 'ECO' | 'NORMAL' | 'TURBO' | 'AUTOMÁTICO';

export type ViewId = 1 | 2 | 3;

export type ThemeMode = 'light' | 'dark';

export interface HistoryPoint {
  time: string;
  serverTemp: number;
  cpuTemp: number;
  cpuPercent: number;
  memPercent: number;
  vibrationG: number;
}

export interface NetConnection {
  id: string;
  pid: number;
  process_name: string;
  username: string;
  local_addr: string;
  remote_addr: string;
  remote_port: number | null;
  protocol: string;
  state: string;
  is_external: boolean;
  is_unusual: boolean;
  flag_reason?: string;
}

export interface ProcessAudit {
  captured_at: string;
  source_host: string;
  pid: number;
  process_name: string;
  command_line: string | null;
  username: string;
  user_uid: number;
  privilege_level: string;
  is_root: boolean;
  working_dir: string | null;
  purpose_inferred: string | null;
  cpu_percent: number;
  mem_percent: number;
  io_read_mb: number;
  io_write_mb: number;
  net_connections: NetConnection[];
}

export interface ThermalDiagnosis {
  cause_type: string;
  summary: string;
  severity: Severity;
  responsible_process: string | null;
  responsible_pid: number | null;
  responsible_user: string | null;
  responsible_is_root: boolean;
  recommendation: string | null;
  confidence: number | null;
  ai_explained: boolean;
  explained_at: string | null;
}

export interface HostTelemetry {
  hostname: string;
  cpu_temp_c: number;
  cpu_percent: number;
  mem_percent: number;
  load_avg_1m: number;
  uptime_human: string;
}

export interface RootCauseFormatted {
  summary: string;
  details: Array<{ label: string; value: string }>;
}

export interface SecurityEvent {
  id: string;
  timestamp: string;
  severity: Severity;
  risk_score: number;
  title: string;
  description: string;
  source: string;
  root_cause_analysis: RootCauseFormatted | null;
}

export interface SensorStatusItem {
  sensor_id: string;
  model: string;
  label: string;
  category: string;
  value: number | null;
  unit: string;
  display_value: string;
  status: 'ok' | 'warning' | 'critical' | 'offline';
  source: string;
}

export interface DashboardSnapshot {
  source_host: string;
  rtc_time: string | null;
  updated_at: string;
  cooling_mode: CoolingProfile;
  global_risk_level: Severity;
  global_risk_score: number;

  // TEMP-01 (DS18B20)
  server_temp_c: number;
  server_temp_delta_c: number;
  threshold_warn_c: number;
  threshold_crit_c: number;
  threshold_max_c: number;

  // DHT11-01
  ambient_temp_c: number;
  ambient_humidity_pct: number;

  // FAN-01 & FAN-02
  fan1_rpm: number;
  fan2_rpm: number;
  fan_pwm_pct: number;

  // REED-01 & REED-02
  door_front_open: boolean;
  door_rear_open: boolean;

  // MPU6050-01
  vibration_g: number;
  vibration_axes: { x: number; y: number; z: number };
  vibration_status: Severity;

  host_telemetry: HostTelemetry;
  thermal_diagnosis: ThermalDiagnosis;
  top_processes: ProcessAudit[];
  external_connections: NetConnection[];
  recent_events: SecurityEvent[];
  sensors: SensorStatusItem[];
}
