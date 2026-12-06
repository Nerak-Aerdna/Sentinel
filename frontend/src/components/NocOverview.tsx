import React from 'react';
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  Cpu,
  DoorClosed,
  DoorOpen,
  Droplets,
  Fan,
  Flame,
  CheckCircle2,
  Terminal,
  Thermometer,
} from 'lucide-react';
import type { DashboardSnapshot } from '../types/sentinel';
import {
  formatTimeShort,
  humanizeCauseType,
  humanizeFanSpeed,
  humanizeProcessName,
  humanizeTempTrend,
  humanizeVibration,
  severityColors,
  tempToSeverity,
} from '../utils/formatters';

interface NocOverviewProps {
  snapshot: DashboardSnapshot;
  isAiLoading: boolean;
  showTechDetails: boolean;
}

export const NocOverview: React.FC<NocOverviewProps> = React.memo(
  ({ snapshot, isAiLoading, showTechDetails }) => {
    const tempSeverity = tempToSeverity(
      snapshot.server_temp_c,
      snapshot.threshold_warn_c,
      snapshot.threshold_crit_c
    );
    const tempColors = severityColors(tempSeverity);
    const tempTrend = humanizeTempTrend(snapshot.server_temp_delta_c);

    // Rango visual de la barra térmica: 20°C a 52°C
    const minScale = 20;
    const maxScale = 52;
    const clampPct = (val: number) =>
      Math.min(100, Math.max(0, ((val - minScale) / (maxScale - minScale)) * 100));

    const tempBarPct = clampPct(snapshot.server_temp_c);
    const warnMarkerPct = clampPct(snapshot.threshold_warn_c);
    const critMarkerPct = clampPct(snapshot.threshold_crit_c);

    const diag = snapshot.thermal_diagnosis;
    const diagColors = severityColors(diag.severity);
    const isNormalDiag = diag.cause_type === 'OPERACION_NORMAL';

    const vibColors = severityColors(snapshot.vibration_status);
    const vibHuman = humanizeVibration(snapshot.vibration_status);
    const anyDoorOpen = snapshot.door_front_open || snapshot.door_rear_open;

    const fan1Human = humanizeFanSpeed(snapshot.fan1_rpm);
    const fan2Human = humanizeFanSpeed(snapshot.fan2_rpm);

    const top4Processes = snapshot.top_processes.slice(0, 4);
    const last3Events = snapshot.recent_events.slice(0, 3);

    const deltaSign = snapshot.server_temp_delta_c > 0 ? '+' : '';
    const tempBadgeLabel =
      tempSeverity === 'critical'
        ? 'MUY CALIENTE'
        : tempSeverity === 'warning'
        ? 'TIBIO / AVISO'
        : 'NORMAL';

    return (
      <main className="h-[556px] w-[1024px] p-[10px] flex gap-[10px] overflow-hidden bg-[#0B0F19]">
        {/* ====================================================================
            COLUMNA IZQUIERDA (38% = 378px) — TEMPERATURA Y SEGURIDAD FÍSICA
           ==================================================================== */}
        <section className="w-[378px] shrink-0 h-[536px] flex flex-col gap-[10px]">
          {/* 1. Tarjeta Temperatura del Servidor + Procesador */}
          <div
            className={`h-[246px] rounded-lg bg-[#131A2A] border p-3 flex flex-col justify-between ${
              tempSeverity === 'critical'
                ? 'border-[#EF4444]'
                : tempSeverity === 'warning'
                ? 'border-[#F59E0B]/70'
                : 'border-[#1F2A44]'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Thermometer className={`w-4 h-4 ${tempColors.text}`} />
                <span className="text-[11.5px] font-bold tracking-wide text-slate-200 uppercase">
                  {showTechDetails ? 'TEMP-01 · DS18B20' : 'TEMPERATURA DEL SERVIDOR'}
                </span>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-[10.5px] font-extrabold ${
                  tempColors.badge
                } ${tempSeverity === 'critical' ? 'animate-noc-pulse' : ''}`}
              >
                {tempBadgeLabel}
              </span>
            </div>

            {/* Valor principal grande (legible a 1m) */}
            <div className="flex items-baseline justify-between my-0.5">
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`font-mono font-extrabold text-[56px] leading-none tracking-tight tabular-nums ${tempColors.text}`}
                >
                  {snapshot.server_temp_c.toFixed(1)}
                </span>
                <span className="font-mono text-[24px] font-bold text-slate-400">°C</span>
              </div>

              <div className="text-right">
                {showTechDetails ? (
                  <>
                    <div className={`font-mono text-[13px] font-bold tabular-nums ${tempTrend.color}`}>
                      {deltaSign}
                      {snapshot.server_temp_delta_c.toFixed(1)}°C / 3s
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 mt-0.5">
                      UMBRAL IA ≥ {snapshot.threshold_crit_c}°C
                    </div>
                  </>
                ) : (
                  <>
                    <div className={`text-[13.5px] font-bold ${tempTrend.color}`}>
                      {tempTrend.text}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Límite seguro: {snapshot.threshold_crit_c}°C
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Barra de progreso hacia umbrales 35°C / 42°C */}
            <div className="space-y-1">
              <div className="relative h-3.5 w-full rounded bg-[#0E1422] border border-[#1F2A44] overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-500 ${tempColors.bar}`}
                  style={{ width: `${tempBarPct}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-[2px] bg-[#F59E0B]"
                  style={{ left: `${warnMarkerPct}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-[2px] bg-[#EF4444]"
                  style={{ left: `${critMarkerPct}%` }}
                />
              </div>

              <div className="relative h-4 text-[10.5px] font-medium text-slate-400 tabular-nums">
                <span className="absolute left-0">{showTechDetails ? '20°C' : 'Fresco'}</span>
                <span
                  className="absolute -translate-x-1/2 text-[#F59E0B] font-bold"
                  style={{ left: `${warnMarkerPct}%` }}
                >
                  35°C Aviso
                </span>
                <span
                  className="absolute -translate-x-1/2 text-[#EF4444] font-bold"
                  style={{ left: `${critMarkerPct}%` }}
                >
                  42°C Peligro
                </span>
                <span className="absolute right-0">52°C</span>
              </div>
            </div>

            {/* Franja Procesador / CPU / Memoria */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1F2A44]">
              <div className="bg-[#0E1422] rounded px-2 py-1.5 border border-[#1F2A44]/80">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-400 uppercase">
                  <Cpu className="w-3 h-3 text-[#38BDF8]" />
                  <span>{showTechDetails ? 'CPU INT' : 'PROCESADOR'}</span>
                </div>
                <div
                  className={`font-mono font-bold text-[18px] leading-tight tabular-nums ${
                    snapshot.host_telemetry.cpu_temp_c >= 65
                      ? 'text-[#EF4444]'
                      : snapshot.host_telemetry.cpu_temp_c >= 55
                      ? 'text-[#F59E0B]'
                      : 'text-slate-100'
                  }`}
                >
                  {snapshot.host_telemetry.cpu_temp_c.toFixed(1)}°C
                </div>
              </div>

              <div className="bg-[#0E1422] rounded px-2 py-1.5 border border-[#1F2A44]/80">
                <div className="text-[10px] font-semibold text-slate-400 uppercase">
                  {showTechDetails ? 'CPU USO' : 'ESFUERZO'}
                </div>
                <div
                  className={`font-mono font-bold text-[18px] leading-tight tabular-nums ${
                    snapshot.host_telemetry.cpu_percent >= 80
                      ? 'text-[#EF4444]'
                      : snapshot.host_telemetry.cpu_percent >= 60
                      ? 'text-[#F59E0B]'
                      : 'text-[#10B981]'
                  }`}
                >
                  {snapshot.host_telemetry.cpu_percent.toFixed(0)}%
                </div>
              </div>

              <div className="bg-[#0E1422] rounded px-2 py-1.5 border border-[#1F2A44]/80">
                <div className="text-[10px] font-semibold text-slate-400 uppercase">
                  {showTechDetails ? 'RAM USO' : 'MEMORIA'}
                </div>
                <div className="font-mono font-bold text-[18px] leading-tight tabular-nums text-slate-100">
                  {snapshot.host_telemetry.mem_percent.toFixed(0)}%
                </div>
              </div>
            </div>
          </div>

          {/* 2. Fila Compacta: Clima Sala + Ventiladores */}
          <div className="h-[135px] grid grid-cols-2 gap-[10px]">
            {/* Clima de la sala */}
            <div className="rounded-lg bg-[#131A2A] border border-[#1F2A44] p-2.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-200 tracking-wide uppercase">
                  {showTechDetails ? 'DHT11-01' : 'CLIMA SALA'}
                </span>
                <Droplets className="w-4 h-4 text-[#38BDF8]" />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between bg-[#0E1422] rounded px-2 py-1 border border-[#1F2A44]/70">
                  <span className="text-[11px] text-slate-400">Ambiente</span>
                  <span className="font-mono font-bold text-[19px] leading-none text-slate-100 tabular-nums">
                    {snapshot.ambient_temp_c.toFixed(1)}
                    <span className="text-[12px] text-slate-400 ml-0.5">°C</span>
                  </span>
                </div>
                <div className="flex items-baseline justify-between bg-[#0E1422] rounded px-2 py-1 border border-[#1F2A44]/70">
                  <span className="text-[11px] text-slate-400">Humedad</span>
                  <span className="font-mono font-bold text-[19px] leading-none text-[#38BDF8] tabular-nums">
                    {Math.round(snapshot.ambient_humidity_pct)}
                    <span className="text-[12px] text-slate-400 ml-0.5">%</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Ventiladores */}
            <div className="rounded-lg bg-[#131A2A] border border-[#1F2A44] p-2.5 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-200 tracking-wide uppercase">
                  VENTILADORES
                </span>
                <div className="flex items-center gap-1 text-[10.5px] font-mono text-slate-400">
                  <Fan className="w-3.5 h-3.5 text-[#10B981]" />
                  {showTechDetails && <span className="tabular-nums">{snapshot.fan_pwm_pct}%</span>}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between bg-[#0E1422] rounded px-2 py-1 border border-[#1F2A44]/70">
                  <span className="text-[11px] text-slate-400">
                    {showTechDetails ? 'FAN-01' : 'Entrada'}
                  </span>
                  {showTechDetails ? (
                    <span className={`font-mono font-bold text-[16px] leading-none tabular-nums ${fan1Human.color}`}>
                      {snapshot.fan1_rpm}
                      <span className="text-[10px] text-slate-400 ml-1">RPM</span>
                    </span>
                  ) : (
                    <span className={`font-bold text-[14px] leading-none ${fan1Human.color}`}>
                      {fan1Human.label}
                    </span>
                  )}
                </div>

                <div className="flex items-baseline justify-between bg-[#0E1422] rounded px-2 py-1 border border-[#1F2A44]/70">
                  <span className="text-[11px] text-slate-400">
                    {showTechDetails ? 'FAN-02' : 'Salida'}
                  </span>
                  {showTechDetails ? (
                    <span className={`font-mono font-bold text-[16px] leading-none tabular-nums ${fan2Human.color}`}>
                      {snapshot.fan2_rpm}
                      <span className="text-[10px] text-slate-400 ml-1">RPM</span>
                    </span>
                  ) : (
                    <span className={`font-bold text-[14px] leading-none ${fan2Human.color}`}>
                      {fan2Human.label}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 3. Fila Seguridad Física: Puertas + Movimiento / Golpes */}
          <div className="h-[135px] grid grid-cols-2 gap-[10px]">
            {/* Puertas del gabinete */}
            <div
              className={`rounded-lg bg-[#131A2A] border p-2.5 flex flex-col justify-between ${
                anyDoorOpen ? 'border-[#EF4444]' : 'border-[#1F2A44]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-200 tracking-wide uppercase">
                  {showTechDetails ? 'PUERTAS · REED' : 'PUERTAS'}
                </span>
                {anyDoorOpen ? (
                  <DoorOpen className="w-4 h-4 text-[#EF4444] animate-noc-pulse" />
                ) : (
                  <DoorClosed className="w-4 h-4 text-[#10B981]" />
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between bg-[#0E1422] rounded px-2 py-1.5 border border-[#1F2A44]/70">
                  <span className="text-[11px] text-slate-400">
                    {showTechDetails ? 'REED-01' : 'Frontal'}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10.5px] font-extrabold ${
                      snapshot.door_front_open
                        ? 'bg-[#EF4444] text-white animate-noc-pulse'
                        : 'bg-[#10B981]/20 text-[#10B981]'
                    }`}
                  >
                    {snapshot.door_front_open ? '¡ABIERTA!' : 'CERRADA'}
                  </span>
                </div>

                <div className="flex items-center justify-between bg-[#0E1422] rounded px-2 py-1.5 border border-[#1F2A44]/70">
                  <span className="text-[11px] text-slate-400">
                    {showTechDetails ? 'REED-02' : 'Trasera'}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10.5px] font-extrabold ${
                      snapshot.door_rear_open
                        ? 'bg-[#EF4444] text-white animate-noc-pulse'
                        : 'bg-[#10B981]/20 text-[#10B981]'
                    }`}
                  >
                    {snapshot.door_rear_open ? '¡ABIERTA!' : 'CERRADA'}
                  </span>
                </div>
              </div>
            </div>

            {/* Movimiento / Golpes */}
            <div
              className={`rounded-lg bg-[#131A2A] border p-2.5 flex flex-col justify-between ${
                snapshot.vibration_status === 'critical'
                  ? 'border-[#EF4444]'
                  : snapshot.vibration_status === 'warning'
                  ? 'border-[#F59E0B]/70'
                  : 'border-[#1F2A44]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-200 tracking-wide uppercase">
                  {showTechDetails ? 'MPU6050-01' : 'MOVIMIENTO'}
                </span>
                <Activity className={`w-4 h-4 ${vibColors.text}`} />
              </div>

              {showTechDetails ? (
                <>
                  <div className="flex items-baseline justify-between">
                    <div className="flex items-baseline gap-1">
                      <span
                        className={`font-mono font-extrabold text-[26px] leading-none tabular-nums ${vibColors.text}`}
                      >
                        {snapshot.vibration_g.toFixed(2)}
                      </span>
                      <span className="font-mono text-[12px] text-slate-400">g</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-extrabold ${vibColors.badge}`}>
                      {snapshot.vibration_status === 'critical'
                        ? 'IMPACTO'
                        : snapshot.vibration_status === 'warning'
                        ? 'VIBRACIÓN'
                        : 'ESTABLE'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-center font-mono text-[10px] bg-[#0E1422] rounded px-1.5 py-1 border border-[#1F2A44]/70 tabular-nums text-slate-300">
                    <span>X:{snapshot.vibration_axes.x.toFixed(2)}</span>
                    <span>Y:{snapshot.vibration_axes.y.toFixed(2)}</span>
                    <span>Z:{snapshot.vibration_axes.z.toFixed(2)}</span>
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col justify-center gap-1.5">
                  <div className={`text-[18px] font-extrabold leading-tight ${vibColors.text}`}>
                    {vibHuman.headline}
                  </div>
                  <div className="text-[11.5px] text-slate-300 bg-[#0E1422] rounded px-2 py-1 border border-[#1F2A44]/70">
                    {vibHuman.sub}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ====================================================================
            COLUMNA DERECHA (62% = 616px) — QUÉ PASA, PROGRAMAS Y AVISOS
           ==================================================================== */}
        <section className="flex-1 min-w-0 h-[536px] flex flex-col gap-[10px]">
          {/* 1. Panel de Diagnóstico Inteligente (IA Explicable) */}
          <div
            className={`h-[164px] rounded-lg bg-[#131A2A] border p-3 flex flex-col justify-between ${
              diag.severity === 'critical'
                ? 'border-[#EF4444]'
                : diag.severity === 'warning'
                ? 'border-[#F59E0B]/70'
                : 'border-[#1F2A44]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <BrainCircuit className={`w-4 h-4 shrink-0 ${diagColors.text}`} />
                <span className="text-[11.5px] font-bold tracking-wide text-slate-200 uppercase">
                  {showTechDetails
                    ? 'IA EXPLICABLE · DIAGNÓSTICO TÉRMICO'
                    : '¿QUÉ ESTÁ PASANDO? · ASISTENTE IA'}
                </span>
                {isAiLoading && (
                  <span className="px-1.5 py-0.5 rounded bg-[#38BDF8]/15 text-[#7DD3FC] text-[10px] font-semibold animate-noc-pulse">
                    Analizando...
                  </span>
                )}
              </div>

              <span
                className={`px-2 py-0.5 rounded text-[11px] font-extrabold shrink-0 ${
                  showTechDetails ? 'font-mono' : ''
                } ${diagColors.badge}`}
              >
                {showTechDetails ? diag.cause_type : humanizeCauseType(diag.cause_type)}
              </span>
            </div>

            {/* Explicación clara en lenguaje humano */}
            <p className="text-[13.5px] leading-[1.38] text-slate-100 font-medium line-clamp-3">
              {diag.summary}
            </p>

            {/* Causa principal / estado tranquilo */}
            <div
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border text-[11.5px] ${
                !isNormalDiag
                  ? `${diagColors.bg} ${diagColors.border}`
                  : 'bg-[#0E1422] border-[#1F2A44]'
              }`}
            >
              {diag.responsible_process ? (
                <div className="flex items-center gap-2 min-w-0">
                  <Flame className={`w-3.5 h-3.5 shrink-0 ${diagColors.text}`} />
                  <span className="text-slate-300 shrink-0">Causado por:</span>
                  <span className="font-bold text-white truncate">
                    {showTechDetails
                      ? `${diag.responsible_process}${diag.responsible_pid ? ` (PID ${diag.responsible_pid})` : ''}`
                      : humanizeProcessName(diag.responsible_process)}
                  </span>
                  {showTechDetails && (
                    <span className="font-mono text-slate-300 shrink-0">
                      @{diag.responsible_user || 'unknown'}
                    </span>
                  )}
                  {diag.responsible_is_root && (
                    <span className="px-1.5 py-0.5 rounded bg-[#EF4444] text-white text-[10px] font-extrabold shrink-0">
                      {showTechDetails ? 'ROOT' : 'ADMIN'}
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-[#10B981] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {showTechDetails
                      ? `SIN PROCESOS ANÓMALOS · HOST ${snapshot.source_host}`
                      : 'Todo en orden · Ningún programa está causando problemas'}
                  </span>
                </div>
              )}

              {showTechDetails && diag.confidence !== null && (
                <span className="font-mono text-[10px] text-slate-300 shrink-0 tabular-nums">
                  CONF {Math.round(diag.confidence * 100)}%
                </span>
              )}
            </div>
          </div>

          {/* 2. Top 4 Programas Más Activos */}
          <div className="h-[188px] rounded-lg bg-[#131A2A] border border-[#1F2A44] p-2.5 flex flex-col">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <Terminal className="w-4 h-4 text-[#38BDF8]" />
                <span className="text-[11.5px] font-bold tracking-wide text-slate-200 uppercase">
                  {showTechDetails
                    ? `TOP 4 PROCESOS · ${snapshot.source_host}`
                    : 'PROGRAMAS QUE MÁS EXIGEN AL SERVIDOR'}
                </span>
              </div>
              <span className="text-[10.5px] text-slate-400">
                {showTechDetails
                  ? `LOAD ${snapshot.host_telemetry.load_avg_1m.toFixed(2)} · [2] AUDITORÍA`
                  : 'Tecla [2] Ver todos'}
              </span>
            </div>

            <div className="flex-1 overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[10px] font-semibold text-slate-400 border-b border-[#1F2A44] uppercase">
                    {showTechDetails && <th className="py-1 w-[54px] font-mono">PID</th>}
                    <th className="py-1">PROGRAMA</th>
                    <th className="py-1 w-[138px]">{showTechDetails ? 'USUARIO' : 'PERMISOS'}</th>
                    <th className="py-1 w-[116px] text-right">PROCESADOR</th>
                    <th className="py-1 w-[72px] text-right">MEMORIA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2A44]/60 text-[12.5px]">
                  {top4Processes.map((proc) => {
                    const cpuHot = proc.cpu_percent >= 50;
                    const cpuWarm = proc.cpu_percent >= 25;
                    return (
                      <tr
                        key={`${proc.pid}-${proc.process_name}`}
                        className={cpuHot ? 'bg-[#EF4444]/10' : ''}
                      >
                        {showTechDetails && (
                          <td className="py-1.5 font-mono text-[11.5px] text-slate-400 tabular-nums">
                            {proc.pid}
                          </td>
                        )}
                        <td className="py-1.5 font-bold text-slate-100 truncate max-w-[235px]">
                          {showTechDetails
                            ? proc.process_name
                            : humanizeProcessName(proc.process_name)}
                        </td>
                        <td className="py-1.5">
                          {showTechDetails ? (
                            <div className="flex items-center gap-1.5 font-mono text-[11.5px]">
                              <span className="text-slate-300 truncate max-w-[78px]">
                                {proc.username}
                              </span>
                              {proc.is_root && (
                                <span className="px-1.5 py-px rounded bg-[#EF4444] text-white text-[9px] font-extrabold leading-4">
                                  ROOT
                                </span>
                              )}
                            </div>
                          ) : proc.is_root ? (
                            <span className="px-2 py-0.5 rounded bg-[#EF4444] text-white text-[10px] font-extrabold">
                              Administrador
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-[#0E1422] border border-[#1F2A44] text-slate-300 text-[10.5px] font-medium">
                              Sistema
                            </span>
                          )}
                        </td>
                        <td className="py-1.5 text-right font-mono">
                          <div className="flex items-center justify-end gap-1.5">
                            <div className="w-11 h-1.5 rounded bg-[#0E1422] overflow-hidden">
                              <div
                                className={`h-full ${
                                  cpuHot
                                    ? 'bg-[#EF4444]'
                                    : cpuWarm
                                    ? 'bg-[#F59E0B]'
                                    : 'bg-[#10B981]'
                                }`}
                                style={{ width: `${Math.min(100, proc.cpu_percent)}%` }}
                              />
                            </div>
                            <span
                              className={`font-bold tabular-nums w-[44px] text-right ${
                                cpuHot
                                  ? 'text-[#EF4444]'
                                  : cpuWarm
                                  ? 'text-[#F59E0B]'
                                  : 'text-slate-100'
                              }`}
                            >
                              {proc.cpu_percent.toFixed(0)}%
                            </span>
                          </div>
                        </td>
                        <td className="py-1.5 text-right font-mono text-slate-200 tabular-nums">
                          {proc.mem_percent.toFixed(0)}%
                        </td>
                      </tr>
                    );
                  })}
                  {top4Processes.length === 0 && (
                    <tr>
                      <td
                        colSpan={showTechDetails ? 5 : 4}
                        className="py-6 text-center text-slate-500 text-[12px]"
                      >
                        Esperando datos de programas del servidor...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Últimos 3 Avisos */}
          <div className="h-[164px] rounded-lg bg-[#131A2A] border border-[#1F2A44] p-2.5 flex flex-col">
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-[#F59E0B]" />
                <span className="text-[11.5px] font-bold tracking-wide text-slate-200 uppercase">
                  {showTechDetails ? 'ÚLTIMAS 3 ALERTAS · EVENTOS' : 'ÚLTIMOS AVISOS'}
                </span>
              </div>
              <span className="text-[10.5px] text-slate-400">Tecla [3] Ver historial</span>
            </div>

            <div className="flex-1 flex flex-col justify-between gap-1.5 overflow-hidden">
              {last3Events.map((evt) => {
                const sc = severityColors(evt.severity);
                return (
                  <div
                    key={evt.id}
                    className="h-[38px] bg-[#0E1422] border border-[#1F2A44] rounded flex items-center gap-2 pr-2.5 overflow-hidden"
                  >
                    <div className={`w-1.5 self-stretch shrink-0 ${sc.bar}`} />
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0 ${sc.badge}`}
                    >
                      {evt.severity === 'critical'
                        ? 'PELIGRO'
                        : evt.severity === 'warning'
                        ? 'AVISO'
                        : 'BIEN'}
                    </span>
                    {showTechDetails && (
                      <span className="px-1.5 py-0.5 rounded bg-[#131A2A] border border-[#1F2A44] font-mono text-[10px] font-bold text-slate-200 tabular-nums shrink-0">
                        RISK {evt.risk_score}
                      </span>
                    )}
                    <span className="text-[12.5px] text-slate-100 font-medium truncate flex-1">
                      {evt.description}
                    </span>
                    <span className="font-mono text-[10.5px] text-slate-400 tabular-nums shrink-0">
                      {formatTimeShort(evt.timestamp)}
                    </span>
                  </div>
                );
              })}
              {last3Events.length === 0 && (
                <div className="flex-1 flex items-center justify-center text-[12.5px] text-slate-400">
                  Sin avisos pendientes. Todo funciona bien.
                </div>
              )}
            </div>
          </div>
        </section>
      </main>
    );
  }
);

NocOverview.displayName = 'NocOverview';
