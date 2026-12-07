import React, { useState } from 'react';
import { AlertOctagon, ChevronDown, ChevronUp, Cpu, Radio } from 'lucide-react';
import type { DashboardSnapshot, SensorStatusItem, ThemeMode } from '../types/sentinel';
import { formatTimeShort, severityColors } from '../utils/formatters';

interface EventsDevicesViewProps {
  snapshot: DashboardSnapshot;
  showTechDetails: boolean;
  theme: ThemeMode;
}

function sensorStatusStyle(status: SensorStatusItem['status'], isDark: boolean) {
  switch (status) {
    case 'critical':
      return {
        dot: 'bg-[#EF4444]',
        card: isDark ? 'bg-[#EF4444]/15 border-[#EF4444]/45' : 'bg-[#FEF2F2] border-[#FECACA]',
        valueText: 'text-[#EF4444]',
        pill: 'bg-[#EF4444] text-white',
        label: 'Peligro',
      };
    case 'warning':
      return {
        dot: 'bg-[#F59E0B]',
        card: isDark ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40' : 'bg-[#FFFBEB] border-[#FDE68A]',
        valueText: 'text-[#F59E0B]',
        pill: 'bg-[#FEF3C7] text-[#B45309]',
        label: 'Aviso',
      };
    case 'offline':
      return {
        dot: 'bg-slate-400',
        card: isDark ? 'bg-white/5 border-white/10' : 'bg-slate-100 border-slate-200',
        valueText: 'text-slate-400',
        pill: 'bg-slate-200 text-slate-600',
        label: 'Sin señal',
      };
    default:
      return {
        dot: 'bg-[#10B981]',
        card: isDark ? 'bg-[#101326] border-[#252C52]' : 'bg-[#F8FAFE] border-[#E6ECF7]',
        valueText: isDark ? 'text-white' : 'text-[#1E1B4B]',
        pill: isDark ? 'bg-[#10B981]/20 text-[#6EE7B7]' : 'bg-[#D1FAE5] text-[#047857]',
        label: 'Bien',
      };
  }
}

export const EventsDevicesView: React.FC<EventsDevicesViewProps> = React.memo(
  ({ snapshot, showTechDetails, theme }) => {
    const [expandedId, setExpandedId] = useState<string | null>(
      snapshot.recent_events[0]?.id ?? null
    );
    const isDark = theme === 'dark';
    const cardClass = isDark ? 'sentinel-card-dark' : 'sentinel-card-light';

    const sensors = snapshot.sensors.slice(0, 11);
    const onlineSensors = sensors.filter((s) => s.status !== 'offline').length;
    const faultSensors = sensors.filter(
      (s) => s.status === 'critical' || s.status === 'warning'
    ).length;

    return (
      <div className="p-3.5 space-y-3.5">
        {/* 1. Grilla aireada de los 11 sensores registrados (4 cols x 3 filas) */}
        <section className={`${cardClass} p-4`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${isDark ? 'bg-[#10B981]/20 text-[#34D399]' : 'bg-[#D1FAE5] text-[#059669]'}`}>
                <Radio className="w-4 h-4" />
              </div>
              <div>
                <h2 className={`text-[12.5px] font-extrabold uppercase tracking-wide ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  Salud de los 11 sensores
                </h2>
                <p className="text-[10.5px] text-slate-400">
                  Actualización automática cada 3 segundos
                </p>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#D1FAE5] text-[#047857] text-[10.5px] font-extrabold tabular-nums">
              {onlineSensors} de 11 activos
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            {sensors.map((sensor) => {
              const st = sensorStatusStyle(sensor.status, isDark);
              return (
                <div
                  key={sensor.sensor_id}
                  className={`rounded-xl border p-2.5 flex flex-col justify-between gap-1.5 ${st.card}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                      <span className={`font-bold text-[11px] truncate ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
                        {showTechDetails ? sensor.sensor_id : sensor.label}
                      </span>
                    </div>
                    <span className={`px-1.5 py-px rounded-full text-[9px] font-extrabold shrink-0 ${st.pill}`}>
                      {st.label}
                    </span>
                  </div>

                  <div className={`font-mono font-extrabold text-[15px] leading-tight tabular-nums truncate ${st.valueText}`}>
                    {sensor.display_value}
                  </div>

                  <div className={`flex items-center justify-between text-[9.5px] pt-1 border-t ${isDark ? 'border-white/10 text-slate-400' : 'border-[#E6ECF7] text-slate-500'}`}>
                    {showTechDetails ? (
                      <>
                        <span className="font-mono truncate">{sensor.model}</span>
                        <span className="font-mono">{sensor.source}</span>
                      </>
                    ) : (
                      <span>{sensor.category}</span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Celda 12: Resumen con degradado frío */}
            <div className="rounded-xl bg-gradient-to-br from-[#6D28D9] via-[#4F46E5] to-[#0EA5E9] p-2.5 flex flex-col justify-between text-white shadow-sm">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[10.5px] uppercase text-white/90">Resumen</span>
                <Cpu className="w-3.5 h-3.5 text-white/90" />
              </div>
              <div className="font-extrabold text-[14.5px]">
                {faultSensors === 0 ? 'Todo bien' : `${faultSensors} con aviso`}
              </div>
              <div className="text-[9.5px] text-white/80 border-t border-white/20 pt-1">
                {showTechDetails ? 'Arduino UNO Q · V2' : 'Sistema protegido'}
              </div>
            </div>
          </div>
        </section>

        {/* 2. Historial Completo de Avisos (clicables para ver análisis RCA) */}
        <section className={`${cardClass} p-4`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${isDark ? 'bg-[#7C3AED]/25 text-[#A78BFA]' : 'bg-[#EDE9FE] text-[#6D28D9]'}`}>
                <AlertOctagon className="w-4 h-4" />
              </div>
              <div>
                <h2 className={`text-[12.5px] font-extrabold uppercase tracking-wide ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  {showTechDetails ? 'Historial de eventos y análisis RCA' : 'Historial de avisos'}
                </h2>
                <p className="text-[10.5px] text-slate-400">
                  Haz clic en cualquier registro para ver la causa completa
                </p>
              </div>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums ${isDark ? 'bg-white/10 text-slate-200' : 'bg-[#EEF2FF] text-[#4338CA]'}`}>
              {snapshot.recent_events.length} eventos
            </span>
          </div>

          <div className="space-y-2">
            {snapshot.recent_events.map((evt) => {
              const sc = severityColors(evt.severity);
              const isOpen = expandedId === evt.id;
              return (
                <article
                  key={evt.id}
                  className={`rounded-xl border overflow-hidden ${
                    evt.severity === 'critical'
                      ? isDark
                        ? 'bg-[#EF4444]/10 border-[#EF4444]/35'
                        : 'bg-[#FEF2F2] border-[#FECACA]'
                      : evt.severity === 'warning'
                      ? isDark
                        ? 'bg-[#F59E0B]/10 border-[#F59E0B]/35'
                        : 'bg-[#FFFBEB] border-[#FDE68A]'
                      : isDark
                      ? 'bg-[#101326] border-[#252C52]'
                      : 'bg-[#F8FAFE] border-[#E6ECF7]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : evt.id)}
                    className="w-full p-3 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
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
                      <div className="min-w-0">
                        <div className={`font-bold text-[12px] truncate ${isDark ? 'text-white' : 'text-slate-800'}`}>
                          {evt.title}
                        </div>
                        <div className={`text-[11.5px] truncate ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                          {evt.description}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {showTechDetails && (
                        <span className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${isDark ? 'bg-white/10 text-slate-200' : 'bg-white border border-[#E2E8F4] text-slate-600'}`}>
                          RISK {evt.risk_score}
                        </span>
                      )}
                      <span className="font-mono text-[10.5px] text-slate-400 tabular-nums">
                        {formatTimeShort(evt.timestamp)}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isOpen && evt.root_cause_analysis && (
                    <div
                      className={`px-3.5 pb-3 pt-2 border-t text-[11.5px] space-y-1.5 ${
                        isDark ? 'border-white/10 text-slate-300' : 'border-[#E6ECF7] text-slate-600'
                      }`}
                    >
                      <div>
                        <strong className="text-[#7C3AED]">
                          {showTechDetails ? 'Análisis RCA:' : '¿Por qué ocurrió?:'}
                        </strong>{' '}
                        {evt.root_cause_analysis.summary}
                      </div>
                      {evt.root_cause_analysis.details.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {evt.root_cause_analysis.details.map((d) => (
                            <span
                              key={`${evt.id}-${d.label}`}
                              className={`px-2 py-0.5 rounded-md font-mono text-[10px] ${
                                isDark
                                  ? 'bg-white/10 text-slate-200'
                                  : 'bg-white border border-[#E2E8F4] text-slate-700'
                              }`}
                            >
                              <strong>{d.label}:</strong> {d.value}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    );
  }
);

EventsDevicesView.displayName = 'EventsDevicesView';
