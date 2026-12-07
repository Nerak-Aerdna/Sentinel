import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Globe,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import type { DashboardSnapshot, HistoryPoint, ThemeMode } from '../types/sentinel';
import { humanizeProcessName } from '../utils/formatters';
import { AreaChart } from './AreaChart';
import { MetricRing } from './MetricRing';

interface AuditViewProps {
  snapshot: DashboardSnapshot;
  history: HistoryPoint[];
  showTechDetails: boolean;
  theme: ThemeMode;
}

export const AuditView: React.FC<AuditViewProps> = React.memo(
  ({ snapshot, history, showTechDetails, theme }) => {
    const [expandedPid, setExpandedPid] = useState<number | null>(null);
    const isDark = theme === 'dark';
    const cardClass = isDark ? 'sentinel-card-dark' : 'sentinel-card-light';
    const insetClass = isDark
      ? 'bg-[#101326] border-[#252C52]'
      : 'bg-[#F8FAFE] border-[#E6ECF7]';

    const rootCount = snapshot.top_processes.filter((p) => p.is_root).length;
    const unusualCount = snapshot.external_connections.filter((c) => c.is_unusual).length;

    const cpuValues = history.map((h) => h.cpuPercent);
    const timeLabels = history.map((h) => h.time.slice(0, 5));

    return (
      <div className="p-3.5 space-y-3.5">
        {/* Fila superior: Curva de uso CPU + Anillos + Estado de Red */}
        <section className="grid grid-cols-12 gap-3.5">
          <div className={`col-span-7 ${cardClass} p-3.5`}>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${isDark ? 'bg-[#7C3AED]/25 text-[#A78BFA]' : 'bg-[#EDE9FE] text-[#6D28D9]'}`}>
                  <Cpu className="w-4 h-4" />
                </div>
                <div>
                  <h2 className={`text-[12px] font-extrabold uppercase tracking-wide ${isDark ? 'text-white' : 'text-slate-800'}`}>
                    Actividad del procesador en vivo
                  </h2>
                  <p className="text-[10.5px] text-slate-400">
                    Evolución del esfuerzo en {snapshot.source_host}
                  </p>
                </div>
              </div>
              <span className="font-mono font-extrabold text-[18px] text-[#7C3AED] tabular-nums">
                {snapshot.host_telemetry.cpu_percent.toFixed(0)}%
              </span>
            </div>

            <AreaChart
              values={cpuValues}
              labels={timeLabels}
              min={0}
              max={100}
              threshold={80}
              thresholdLabel="80% Alto"
              strokeStart="#7C3AED"
              strokeEnd="#0EA5E9"
              fillTop="#7C3AED"
              unit="%"
              height={116}
              isDark={isDark}
            />
          </div>

          <div className={`col-span-5 ${cardClass} p-3.5 flex flex-col justify-between`}>
            <div className="flex items-center justify-between">
              <span className={`text-[12px] font-bold uppercase ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
                Resumen rápido
              </span>
              <span className="text-[10.5px] text-slate-400">
                Activo {snapshot.host_telemetry.uptime_human}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 my-1">
              <MetricRing
                value={snapshot.host_telemetry.cpu_percent}
                size={76}
                strokeWidth={7}
                startColor="#7C3AED"
                endColor="#0EA5E9"
                isDark={isDark}
                label="CPU"
              />
              <MetricRing
                value={snapshot.host_telemetry.mem_percent}
                size={76}
                strokeWidth={7}
                startColor="#0EA5E9"
                endColor="#10B981"
                isDark={isDark}
                label="Memoria"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className={`rounded-xl border px-2.5 py-1.5 flex items-center justify-between ${insetClass}`}>
                <span className="text-[11px] text-slate-400">Admin</span>
                <span className="font-mono font-extrabold text-[13px] text-[#EF4444] tabular-nums">
                  {rootCount}
                </span>
              </div>
              <div className={`rounded-xl border px-2.5 py-1.5 flex items-center justify-between ${insetClass}`}>
                <span className="text-[11px] text-slate-400">Salidas red</span>
                <span
                  className={`font-mono font-extrabold text-[13px] tabular-nums ${
                    unusualCount > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'
                  }`}
                >
                  {snapshot.external_connections.length}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Conexiones a internet */}
        <section className={`${cardClass} p-4`}>
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${isDark ? 'bg-[#0EA5E9]/20 text-[#38BDF8]' : 'bg-[#E0F2FE] text-[#0284C7]'}`}>
                <Globe className="w-4 h-4" />
              </div>
              <h2 className={`text-[12.5px] font-extrabold uppercase tracking-wide ${isDark ? 'text-white' : 'text-slate-800'}`}>
                Conexiones a internet
              </h2>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold ${
                unusualCount > 0 ? 'bg-[#EF4444] text-white' : 'bg-[#D1FAE5] text-[#047857]'
              }`}
            >
              {unusualCount > 0 ? `${unusualCount} para revisar` : 'Red segura'}
            </span>
          </div>

          {snapshot.external_connections.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5">
              {snapshot.external_connections.map((conn) => (
                <div
                  key={conn.id}
                  className={`rounded-xl border p-3 flex flex-col gap-1 ${
                    conn.is_unusual
                      ? isDark
                        ? 'bg-[#EF4444]/10 border-[#EF4444]/40'
                        : 'bg-[#FEF2F2] border-[#FECACA]'
                      : insetClass
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {conn.is_unusual && <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />}
                      <span className={`font-bold text-[12px] truncate ${isDark ? 'text-white' : 'text-slate-800'}`}>
                        {showTechDetails ? conn.process_name : humanizeProcessName(conn.process_name)}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0 ${
                        conn.is_unusual
                          ? 'bg-[#EF4444] text-white'
                          : isDark
                          ? 'bg-[#0EA5E9]/20 text-[#38BDF8]'
                          : 'bg-[#E0F2FE] text-[#0369A1]'
                      }`}
                    >
                      {conn.is_unusual ? 'REVISAR' : 'EXTERNA'}
                    </span>
                  </div>
                  <div className="font-mono text-[12px] font-bold text-[#4F46E5] tabular-nums">
                    {conn.remote_addr}
                    {showTechDetails && conn.remote_port ? `:${conn.remote_port}` : ''}
                  </div>
                  {conn.flag_reason && (
                    <div className={`text-[11px] leading-snug ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                      {conn.flag_reason}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className={`rounded-xl border p-4 text-center text-[12px] ${isDark ? 'bg-[#10B981]/10 border-[#10B981]/25 text-[#6EE7B7]' : 'bg-[#F0FDF9] border-[#CCFBF1] text-[#047857]'}`}>
              Sin conexiones externas sospechosas. Solo tráfico normal dentro de tu red local.
            </div>
          )}
        </section>

        {/* Lista completa de programas (clicable para detalle profundo) */}
        <section className={`${cardClass} p-4`}>
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${isDark ? 'bg-[#7C3AED]/25 text-[#A78BFA]' : 'bg-[#EDE9FE] text-[#6D28D9]'}`}>
                <Terminal className="w-4 h-4" />
              </div>
              <div>
                <h2 className={`text-[12.5px] font-extrabold uppercase tracking-wide ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  Todos los programas ({snapshot.top_processes.length})
                </h2>
                <p className="text-[10.5px] text-slate-400">
                  Haz clic en una fila para ver comando completo, PID e I/O
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            {snapshot.top_processes.map((proc) => {
              const isOpen = expandedPid === proc.pid;
              const hot = proc.cpu_percent >= 50;
              const warm = proc.cpu_percent >= 25;
              return (
                <div
                  key={`${proc.pid}-${proc.process_name}`}
                  className={`rounded-xl border ${
                    hot
                      ? isDark
                        ? 'bg-[#EF4444]/10 border-[#EF4444]/35'
                        : 'bg-[#FEF2F2] border-[#FECACA]'
                      : insetClass
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedPid(isOpen ? null : proc.pid)}
                    className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {isOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className={`font-bold text-[12px] truncate ${isDark ? 'text-white' : 'text-slate-800'}`}>
                            {showTechDetails ? proc.process_name : humanizeProcessName(proc.process_name)}
                          </span>
                          {proc.is_root && (
                            <span className="px-1.5 py-px rounded-full bg-[#EF4444] text-white text-[9px] font-extrabold">
                              {showTechDetails ? 'ROOT' : 'Admin'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[430px]">
                          {proc.purpose_inferred || 'Tarea interna del servidor'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0 font-mono text-[11.5px]">
                      <span
                        className={`font-extrabold tabular-nums ${
                          hot ? 'text-[#EF4444]' : warm ? 'text-[#F59E0B]' : 'text-[#10B981]'
                        }`}
                      >
                        CPU {proc.cpu_percent.toFixed(0)}%
                      </span>
                      <span className={`tabular-nums ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                        RAM {proc.mem_percent.toFixed(0)}%
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div
                      className={`px-8 pb-2.5 pt-1.5 border-t font-mono text-[10.5px] space-y-1 ${
                        isDark ? 'border-white/10 text-slate-300' : 'border-[#E6ECF7] text-slate-600'
                      }`}
                    >
                      <div className="flex flex-wrap gap-x-4 gap-y-0.5">
                        <span>Nombre real: {proc.process_name}</span>
                        <span>PID: {proc.pid}</span>
                        <span>Usuario: {proc.username}</span>
                        <span>Lectura: {proc.io_read_mb.toFixed(1)} MB</span>
                        <span>Escritura: {proc.io_write_mb.toFixed(1)} MB</span>
                      </div>
                      {proc.command_line && (
                        <div className="text-slate-400 break-all">Comando: {proc.command_line}</div>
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

AuditView.displayName = 'AuditView';
