import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cpu,
  DoorClosed,
  DoorOpen,
  Droplets,
  Fan,
  Flame,
  Sparkles,
  Terminal,
  Thermometer,
} from 'lucide-react';
import type { DashboardSnapshot, HistoryPoint, ThemeMode, ViewId } from '../types/sentinel';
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
import { AreaChart } from './AreaChart';
import { MetricRing } from './MetricRing';
import { PulseWave } from './PulseWave';

interface NocOverviewProps {
  snapshot: DashboardSnapshot;
  history: HistoryPoint[];
  isAiLoading: boolean;
  showTechDetails: boolean;
  theme: ThemeMode;
  onSelectView: (v: ViewId) => void;
}

export const NocOverview: React.FC<NocOverviewProps> = React.memo(
  ({ snapshot, history, isAiLoading, showTechDetails, theme, onSelectView }) => {
    const [expandedPid, setExpandedPid] = useState<number | null>(null);
    const [expandedEventId, setExpandedEventId] = useState<string | null>(null);

    const isDark = theme === 'dark';
    const cardClass = isDark ? 'sentinel-card-dark' : 'sentinel-card-light';
    const insetClass = isDark
      ? 'bg-[#101326] border-[#252C52]'
      : 'bg-[#F8FAFE] border-[#E6ECF7]';

    const tempSeverity = tempToSeverity(
      snapshot.server_temp_c,
      snapshot.threshold_warn_c,
      snapshot.threshold_crit_c
    );
    const tempColors = severityColors(tempSeverity);
    const tempTrend = humanizeTempTrend(snapshot.server_temp_delta_c);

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

    const tempBadgeLabel =
      tempSeverity === 'critical'
        ? '¡Muy caliente!'
        : tempSeverity === 'warning'
        ? 'Tibio · Aviso'
        : 'Fresco · Normal';

    const tempValues = history.map((h) => h.serverTemp);
    const timeLabels = history.map((h) => h.time.slice(0, 5));

    const chartStrokeStart =
      tempSeverity === 'critical' ? '#F59E0B' : tempSeverity === 'warning' ? '#F59E0B' : '#7C3AED';
    const chartStrokeEnd =
      tempSeverity === 'critical' ? '#EF4444' : tempSeverity === 'warning' ? '#D97706' : '#0EA5E9';

    return (
      <div className="p-3.5 space-y-3.5">
        {/* ================================================================
            1. ASISTENTE IA — ¿QUÉ ESTÁ PASANDO? (Siempre visible arriba)
           ================================================================ */}
        <section
          className={`${cardClass} overflow-hidden ${
            diag.severity === 'critical'
              ? '!border-[#EF4444] ring-2 ring-[#EF4444]/20'
              : diag.severity === 'warning'
              ? '!border-[#F59E0B]/70'
              : ''
          }`}
        >
          <div
            className={`px-4 py-2.5 border-b flex items-center justify-between gap-2 ${
              diag.severity === 'critical'
                ? isDark
                  ? 'bg-[#EF4444]/15 border-[#EF4444]/30'
                  : 'bg-[#FEF2F2] border-[#FECACA]'
                : diag.severity === 'warning'
                ? isDark
                  ? 'bg-[#F59E0B]/15 border-[#F59E0B]/30'
                  : 'bg-[#FFFBEB] border-[#FDE68A]'
                : isDark
                ? 'bg-gradient-to-r from-[#5B21B6]/25 via-[#312E81]/25 to-[#0E7490]/20 border-[#262D52]'
                : 'bg-gradient-to-r from-[#F5F3FF] via-[#EFF6FF] to-[#ECFEFF] border-[#E6ECF7]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                  diag.severity === 'critical'
                    ? 'bg-[#EF4444] text-white'
                    : diag.severity === 'warning'
                    ? 'bg-[#F59E0B] text-white'
                    : 'bg-gradient-to-br from-[#7C3AED] to-[#0EA5E9] text-white'
                }`}
              >
                {isNormalDiag ? (
                  <Sparkles className="w-3.5 h-3.5" />
                ) : (
                  <BrainCircuit className="w-3.5 h-3.5" />
                )}
              </div>
              <span
                className={`text-[12px] font-extrabold tracking-wide uppercase ${
                  isDark ? 'text-white' : 'text-slate-800'
                }`}
              >
                {showTechDetails
                  ? 'IA Explicable · Diagnóstico térmico'
                  : '¿Qué está pasando ahora? · Asistente IA'}
              </span>
              {isAiLoading && (
                <span className="px-2 py-0.5 rounded-full bg-[#7C3AED]/20 text-[#7C3AED] text-[10px] font-bold animate-noc-pulse">
                  Analizando...
                </span>
              )}
            </div>

            <span
              className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold shrink-0 ${
                showTechDetails ? 'font-mono' : ''
              } ${
                diag.severity === 'critical'
                  ? 'bg-[#EF4444] text-white'
                  : isDark
                  ? 'bg-white/10 text-slate-100'
                  : diagColors.softBadge
              }`}
            >
              {showTechDetails ? diag.cause_type : humanizeCauseType(diag.cause_type)}
            </span>
          </div>

          <div className="px-4 py-3 flex flex-col gap-2">
            <p
              className={`text-[13.5px] leading-relaxed font-medium ${
                isDark ? 'text-slate-200' : 'text-slate-700'
              }`}
            >
              {diag.summary}
            </p>

            <div
              className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-[11.5px] ${
                !isNormalDiag
                  ? isDark
                    ? 'bg-[#EF4444]/10 border-[#EF4444]/35 text-slate-100'
                    : `${diagColors.bg} ${diagColors.border}`
                  : isDark
                  ? 'bg-[#10B981]/10 border-[#10B981]/25 text-[#6EE7B7]'
                  : 'bg-[#F0FDF9] border-[#CCFBF1] text-[#047857]'
              }`}
            >
              {diag.responsible_process ? (
                <div className="flex items-center gap-2 min-w-0">
                  <Flame className={`w-3.5 h-3.5 shrink-0 ${diagColors.text}`} />
                  <span className={isDark ? 'text-slate-300' : 'text-slate-600'}>Causado por:</span>
                  <span className={`font-bold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {showTechDetails
                      ? `${diag.responsible_process}${diag.responsible_pid ? ` (PID ${diag.responsible_pid})` : ''}`
                      : humanizeProcessName(diag.responsible_process)}
                  </span>
                  {diag.responsible_is_root && (
                    <span className="px-2 py-0.5 rounded-full bg-[#EF4444] text-white text-[9.5px] font-extrabold shrink-0">
                      {showTechDetails ? 'ROOT' : 'ADMIN'}
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  <span>Todo tranquilo · El servidor trabaja con total normalidad</span>
                </div>
              )}

              {showTechDetails && diag.confidence !== null && (
                <span className="font-mono text-[10px] font-bold opacity-80 shrink-0 tabular-nums">
                  CONF {Math.round(diag.confidence * 100)}%
                </span>
              )}
            </div>
          </div>
        </section>

        {/* ================================================================
            2. FILA HERO: TEMPERATURA + GRÁFICA SUAVE | ANILLOS CPU / RAM
           ================================================================ */}
        <section className="grid grid-cols-12 gap-3.5">
          {/* Izquierda (7 cols): Temperatura del Servidor + Curva en vivo */}
          <div
            className={`col-span-7 ${cardClass} p-3.5 flex flex-col justify-between ${
              tempSeverity === 'critical' ? '!border-[#EF4444]' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                      tempSeverity === 'critical'
                        ? 'bg-[#FEE2E2] text-[#DC2626]'
                        : isDark
                        ? 'bg-[#6D28D9]/25 text-[#A78BFA]'
                        : 'bg-gradient-to-br from-[#EDE9FE] to-[#E0F2FE] text-[#6D28D9]'
                    }`}
                  >
                    <Thermometer className="w-4 h-4" />
                  </div>
                  <span
                    className={`text-[12px] font-bold uppercase tracking-wide ${
                      isDark ? 'text-slate-200' : 'text-slate-700'
                    }`}
                  >
                    {showTechDetails ? 'TEMP-01 · DS18B20' : 'Temperatura del servidor'}
                  </span>
                </div>

                <div className="flex items-baseline gap-1.5 mt-2">
                  <span
                    className={`font-mono font-extrabold text-[44px] leading-none tracking-tight tabular-nums ${
                      tempSeverity === 'critical'
                        ? 'text-[#EF4444]'
                        : tempSeverity === 'warning'
                        ? 'text-[#F59E0B]'
                        : isDark
                        ? 'text-white'
                        : 'text-[#1E1B4B]'
                    }`}
                  >
                    {snapshot.server_temp_c.toFixed(1)}
                  </span>
                  <span className="font-mono text-[20px] font-bold text-slate-400">°C</span>
                  <span
                    className={`ml-2 px-2 py-0.5 rounded-full text-[11px] font-bold ${tempTrend.bg} ${tempTrend.color}`}
                  >
                    {tempTrend.text}
                  </span>
                </div>
              </div>

              <div className="text-right space-y-1">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold ${
                    tempSeverity === 'critical'
                      ? 'bg-[#EF4444] text-white animate-noc-pulse'
                      : isDark
                      ? 'bg-[#10B981]/20 text-[#6EE7B7]'
                      : tempColors.softBadge
                  }`}
                >
                  {tempBadgeLabel}
                </span>
                <div className={`text-[10.5px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Límite seguro: {snapshot.threshold_crit_c}°C
                </div>
              </div>
            </div>

            {/* Gráfica suave en tiempo real */}
            <div className="mt-1">
              <AreaChart
                values={tempValues}
                labels={timeLabels}
                min={22}
                max={50}
                threshold={42}
                thresholdLabel="42°C Peligro"
                strokeStart={chartStrokeStart}
                strokeEnd={chartStrokeEnd}
                fillTop={chartStrokeStart}
                unit="°"
                height={118}
                isDark={isDark}
              />
            </div>
          </div>

          {/* Derecha (5 cols): Anillos circulares de Rendimiento + Clima Sala */}
          <div className={`col-span-5 ${cardClass} p-3.5 flex flex-col justify-between`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                    isDark ? 'bg-[#0EA5E9]/20 text-[#38BDF8]' : 'bg-[#E0F2FE] text-[#0284C7]'
                  }`}
                >
                  <Cpu className="w-4 h-4" />
                </div>
                <span
                  className={`text-[12px] font-bold uppercase tracking-wide ${
                    isDark ? 'text-slate-200' : 'text-slate-700'
                  }`}
                >
                  Rendimiento
                </span>
              </div>
              <span
                className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  isDark ? 'bg-[#1F2547] text-[#A78BFA]' : 'bg-[#EEF2FF] text-[#4F46E5]'
                }`}
              >
                CPU {snapshot.host_telemetry.cpu_temp_c.toFixed(1)}°C
              </span>
            </div>

            {/* Dos anillos circulares grandes y limpios */}
            <div className="grid grid-cols-2 gap-3 my-2">
              <MetricRing
                value={snapshot.host_telemetry.cpu_percent}
                size={84}
                strokeWidth={7.5}
                startColor={snapshot.host_telemetry.cpu_percent >= 75 ? '#EF4444' : '#7C3AED'}
                endColor={snapshot.host_telemetry.cpu_percent >= 75 ? '#F59E0B' : '#0EA5E9'}
                isDark={isDark}
                label="Procesador"
                sublabel={snapshot.host_telemetry.cpu_percent >= 75 ? 'Muy exigido' : 'Uso normal'}
              />

              <MetricRing
                value={snapshot.host_telemetry.mem_percent}
                size={84}
                strokeWidth={7.5}
                startColor="#0EA5E9"
                endColor="#10B981"
                isDark={isDark}
                label="Memoria"
                sublabel="RAM activa"
              />
            </div>

            {/* Franja inferior: Clima de la sala */}
            <div className={`grid grid-cols-2 gap-2 pt-2.5 border-t ${isDark ? 'border-[#252C52]' : 'border-[#EDF1F8]'}`}>
              <div className={`rounded-xl border px-2.5 py-1.5 flex items-center justify-between ${insetClass}`}>
                <span className="text-[11px] text-slate-400">Sala</span>
                <span className={`font-mono font-extrabold text-[14px] tabular-nums ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  {snapshot.ambient_temp_c.toFixed(1)}°C
                </span>
              </div>
              <div className={`rounded-xl border px-2.5 py-1.5 flex items-center justify-between ${insetClass}`}>
                <span className="flex items-center gap-1 text-[11px] text-slate-400">
                  <Droplets className="w-3 h-3 text-[#0EA5E9]" />
                  Hum.
                </span>
                <span className="font-mono font-extrabold text-[14px] text-[#0EA5E9] tabular-nums">
                  {Math.round(snapshot.ambient_humidity_pct)}%
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            3. FILA HARDWARE Y SEGURIDAD FÍSICA (3 TARJETAS LIMPIAS)
           ================================================================ */}
        <section className="grid grid-cols-3 gap-3.5">
          {/* Ventiladores */}
          <div className={`${cardClass} p-3 flex flex-col justify-between gap-2`}>
            <div className="flex items-center justify-between">
              <span className={`text-[11.5px] font-bold uppercase ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                Ventiladores
              </span>
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${isDark ? 'bg-[#10B981]/20 text-[#34D399]' : 'bg-[#D1FAE5] text-[#059669]'}`}>
                <Fan className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${insetClass}`}>
                <span className="text-[11px] text-slate-400">{showTechDetails ? 'FAN-01' : 'Entrada'}</span>
                {showTechDetails ? (
                  <span className={`font-mono font-bold text-[13px] tabular-nums ${fan1Human.color}`}>
                    {snapshot.fan1_rpm} RPM
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold ${fan1Human.pillBg} ${fan1Human.color}`}>
                    {fan1Human.label}
                  </span>
                )}
              </div>
              <div className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${insetClass}`}>
                <span className="text-[11px] text-slate-400">{showTechDetails ? 'FAN-02' : 'Salida'}</span>
                {showTechDetails ? (
                  <span className={`font-mono font-bold text-[13px] tabular-nums ${fan2Human.color}`}>
                    {snapshot.fan2_rpm} RPM
                  </span>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold ${fan2Human.pillBg} ${fan2Human.color}`}>
                    {fan2Human.label}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Puertas del gabinete */}
          <div
            className={`${cardClass} p-3 flex flex-col justify-between gap-2 ${
              anyDoorOpen ? '!border-[#EF4444]' : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <span className={`text-[11.5px] font-bold uppercase ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                {showTechDetails ? 'Puertas · REED' : 'Puertas'}
              </span>
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                  anyDoorOpen
                    ? 'bg-[#FEE2E2] text-[#DC2626] animate-noc-pulse'
                    : isDark
                    ? 'bg-[#10B981]/20 text-[#34D399]'
                    : 'bg-[#D1FAE5] text-[#059669]'
                }`}
              >
                {anyDoorOpen ? <DoorOpen className="w-3.5 h-3.5" /> : <DoorClosed className="w-3.5 h-3.5" />}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${insetClass}`}>
                <span className="text-[11px] text-slate-400">{showTechDetails ? 'REED-01' : 'Frontal'}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold ${
                    snapshot.door_front_open
                      ? 'bg-[#EF4444] text-white'
                      : 'bg-[#D1FAE5] text-[#047857]'
                  }`}
                >
                  {snapshot.door_front_open ? '¡ABIERTA!' : 'Cerrada'}
                </span>
              </div>
              <div className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${insetClass}`}>
                <span className="text-[11px] text-slate-400">{showTechDetails ? 'REED-02' : 'Trasera'}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold ${
                    snapshot.door_rear_open
                      ? 'bg-[#EF4444] text-white'
                      : 'bg-[#D1FAE5] text-[#047857]'
                  }`}
                >
                  {snapshot.door_rear_open ? '¡ABIERTA!' : 'Cerrada'}
                </span>
              </div>
            </div>
          </div>

          {/* Estabilidad + Onda de pulso morada estilo logo Sentinel */}
          <div className={`${cardClass} p-3 flex flex-col justify-between gap-1`}>
            <div className="flex items-center justify-between">
              <span className={`text-[11.5px] font-bold uppercase ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                {showTechDetails ? 'MPU6050-01' : 'Estabilidad'}
              </span>
              <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${isDark ? 'bg-[#7C3AED]/25 text-[#A78BFA]' : 'bg-[#EDE9FE] text-[#6D28D9]'}`}>
                <Activity className="w-3.5 h-3.5" />
              </div>
            </div>

            <PulseWave
              vibrationG={snapshot.vibration_g}
              status={snapshot.vibration_status}
              isDark={isDark}
            />

            <div className="flex items-center justify-between">
              <span className={`text-[12px] font-extrabold ${vibColors.text}`}>
                {vibHuman.headline}
              </span>
              <span className="font-mono text-[10.5px] text-slate-400 tabular-nums">
                {showTechDetails ? `${snapshot.vibration_g.toFixed(2)} g` : 'Firme'}
              </span>
            </div>
          </div>
        </section>

        {/* ================================================================
            4. SECCIÓN DESPLAZABLE (CON RUEDITA): PROGRAMAS CLICABLES
           ================================================================ */}
        <section className={`${cardClass} p-4`}>
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${isDark ? 'bg-[#7C3AED]/25 text-[#A78BFA]' : 'bg-[#EDE9FE] text-[#6D28D9]'}`}>
                <Terminal className="w-4 h-4" />
              </div>
              <div>
                <h3 className={`text-[12.5px] font-extrabold uppercase tracking-wide ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  Programas que más trabajan
                </h3>
                <p className="text-[10.5px] text-slate-400">
                  Haz clic en cualquier programa para ver su detalle técnico
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectView(2)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#4F46E5] hover:bg-[#EEF2FF] transition-colors cursor-pointer"
            >
              <span>Ver todos</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            {top4Processes.map((proc) => {
              const isOpen = expandedPid === proc.pid;
              const cpuHot = proc.cpu_percent >= 50;
              const cpuWarm = proc.cpu_percent >= 25;
              return (
                <div
                  key={`${proc.pid}-${proc.process_name}`}
                  className={`rounded-xl border transition-colors ${
                    cpuHot
                      ? isDark
                        ? 'bg-[#EF4444]/10 border-[#EF4444]/35'
                        : 'bg-[#FEF2F2] border-[#FECACA]'
                      : insetClass
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedPid(isOpen ? null : proc.pid)}
                    className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {isOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <span className={`text-[12.5px] font-bold truncate ${isDark ? 'text-white' : 'text-slate-800'}`}>
                        {showTechDetails ? proc.process_name : humanizeProcessName(proc.process_name)}
                      </span>
                      {proc.is_root ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#EF4444] text-white text-[9.5px] font-extrabold shrink-0">
                          {showTechDetails ? 'ROOT' : 'Admin'}
                        </span>
                      ) : (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-semibold shrink-0 ${
                            isDark ? 'bg-white/10 text-slate-300' : 'bg-[#EEF2FF] text-[#4338CA]'
                          }`}
                        >
                          Sistema
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0 font-mono text-[12px]">
                      <div className="flex items-center gap-2">
                        <div className={`w-20 h-2 rounded-full overflow-hidden ${isDark ? 'bg-[#242B4D]' : 'bg-[#E5ECF8]'}`}>
                          <div
                            className={`h-full rounded-full ${
                              cpuHot
                                ? 'bg-gradient-to-r from-[#EF4444] to-[#DC2626]'
                                : cpuWarm
                                ? 'bg-gradient-to-r from-[#F59E0B] to-[#D97706]'
                                : 'bg-gradient-to-r from-[#7C3AED] to-[#0EA5E9]'
                            }`}
                            style={{ width: `${Math.min(100, proc.cpu_percent)}%` }}
                          />
                        </div>
                        <span
                          className={`font-extrabold tabular-nums w-[40px] text-right ${
                            cpuHot
                              ? 'text-[#EF4444]'
                              : cpuWarm
                              ? 'text-[#F59E0B]'
                              : isDark
                              ? 'text-slate-100'
                              : 'text-slate-700'
                          }`}
                        >
                          {proc.cpu_percent.toFixed(0)}%
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400 tabular-nums w-[54px] text-right">
                        RAM {proc.mem_percent.toFixed(0)}%
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div
                      className={`px-8 pb-2.5 pt-1 border-t text-[11px] space-y-1 ${
                        isDark ? 'border-[#252C52] text-slate-300' : 'border-[#E6ECF7] text-slate-600'
                      }`}
                    >
                      <div>
                        <strong>¿Qué hace?:</strong>{' '}
                        {proc.purpose_inferred || 'Servicio interno del sistema Debian'}
                      </div>
                      <div className="font-mono text-[10.5px] text-slate-400 flex flex-wrap gap-x-4 gap-y-0.5">
                        <span>Proceso: {proc.process_name}</span>
                        <span>PID: {proc.pid}</span>
                        <span>Usuario: {proc.username}</span>
                        <span>
                          Disco: {(proc.io_read_mb + proc.io_write_mb).toFixed(1)} MB
                        </span>
                      </div>
                      {proc.command_line && (
                        <div className="font-mono text-[10px] text-slate-400 truncate">
                          Comando: {proc.command_line}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ================================================================
            5. ÚLTIMOS AVISOS (CLICABLES PARA VER MOTIVO COMPLETO)
           ================================================================ */}
        <section className={`${cardClass} p-4`}>
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${isDark ? 'bg-[#0EA5E9]/20 text-[#38BDF8]' : 'bg-[#E0F2FE] text-[#0284C7]'}`}>
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className={`text-[12.5px] font-extrabold uppercase tracking-wide ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  Últimos avisos
                </h3>
                <p className="text-[10.5px] text-slate-400">
                  Haz clic en un aviso para ver por qué ocurrió
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectView(3)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-[#4F46E5] hover:bg-[#EEF2FF] transition-colors cursor-pointer"
            >
              <span>Historial y 11 sensores</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            {last3Events.map((evt) => {
              const sc = severityColors(evt.severity);
              const isOpen = expandedEventId === evt.id;
              return (
                <div
                  key={evt.id}
                  className={`rounded-xl border transition-colors ${
                    evt.severity === 'critical'
                      ? isDark
                        ? 'bg-[#EF4444]/10 border-[#EF4444]/35'
                        : 'bg-[#FEF2F2] border-[#FECACA]'
                      : evt.severity === 'warning'
                      ? isDark
                        ? 'bg-[#F59E0B]/10 border-[#F59E0B]/35'
                        : 'bg-[#FFFBEB] border-[#FDE68A]'
                      : insetClass
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedEventId(isOpen ? null : evt.id)}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0 ${
                        evt.severity === 'critical' ? 'bg-[#EF4444] text-white' : sc.softBadge
                      }`}
                    >
                      {evt.severity === 'critical'
                        ? 'PELIGRO'
                        : evt.severity === 'warning'
                        ? 'AVISO'
                        : 'BIEN'}
                    </span>
                    <span className={`text-[12px] font-medium flex-1 truncate ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                      {evt.description}
                    </span>
                    <span className="font-mono text-[10.5px] text-slate-400 tabular-nums shrink-0">
                      {formatTimeShort(evt.timestamp)}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isOpen && evt.root_cause_analysis && (
                    <div
                      className={`px-3.5 pb-2.5 pt-1.5 border-t text-[11.5px] space-y-1 ${
                        isDark ? 'border-white/10 text-slate-300' : 'border-[#E6ECF7] text-slate-600'
                      }`}
                    >
                      <div>
                        <strong className="text-[#7C3AED]">Motivo:</strong>{' '}
                        {evt.root_cause_analysis.summary}
                      </div>
                      {evt.root_cause_analysis.details.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-0.5">
                          {evt.root_cause_analysis.details.map((d) => (
                            <span
                              key={`${evt.id}-${d.label}`}
                              className={`px-2 py-0.5 rounded-md font-mono text-[10px] ${
                                isDark ? 'bg-white/10 text-slate-200' : 'bg-white border border-[#E2E8F4] text-slate-600'
                              }`}
                            >
                              {d.label}: {d.value}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }
);

NocOverview.displayName = 'NocOverview';
