import React from 'react';
import { AlertOctagon, Cpu, Radio } from 'lucide-react';
import type { DashboardSnapshot, SensorStatusItem } from '../types/sentinel';
import { formatTimeShort, severityColors } from '../utils/formatters';

interface EventsDevicesViewProps {
  snapshot: DashboardSnapshot;
  showTechDetails: boolean;
}

function sensorStatusStyle(status: SensorStatusItem['status']) {
  switch (status) {
    case 'critical':
      return {
        dot: 'bg-[#EF4444]',
        border: 'border-[#EF4444]/75',
        valueText: 'text-[#EF4444]',
        pill: 'bg-[#EF4444] text-white',
        label: 'Peligro',
      };
    case 'warning':
      return {
        dot: 'bg-[#F59E0B]',
        border: 'border-[#F59E0B]/65',
        valueText: 'text-[#F59E0B]',
        pill: 'bg-[#F59E0B] text-[#0B0F19]',
        label: 'Aviso',
      };
    case 'offline':
      return {
        dot: 'bg-slate-500',
        border: 'border-slate-600/60',
        valueText: 'text-slate-400',
        pill: 'bg-slate-700 text-slate-200',
        label: 'Sin señal',
      };
    default:
      return {
        dot: 'bg-[#10B981]',
        border: 'border-[#1F2A44]',
        valueText: 'text-slate-100',
        pill: 'bg-[#10B981]/20 text-[#10B981]',
        label: 'Bien',
      };
  }
}

export const EventsDevicesView: React.FC<EventsDevicesViewProps> = React.memo(
  ({ snapshot, showTechDetails }) => {
    const events = snapshot.recent_events.slice(0, 4);
    const sensors = snapshot.sensors.slice(0, 11);
    const onlineSensors = sensors.filter((s) => s.status !== 'offline').length;
    const faultSensors = sensors.filter(
      (s) => s.status === 'critical' || s.status === 'warning'
    ).length;

    return (
      <main className="h-[556px] w-[1024px] p-[10px] flex gap-[10px] overflow-hidden bg-[#0B0F19]">
        {/* Historial detallado de avisos (52% ancho) */}
        <section className="w-[518px] shrink-0 h-[536px] rounded-lg bg-[#131A2A] border border-[#1F2A44] p-3 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <AlertOctagon className="w-4 h-4 text-[#F59E0B]" />
              <h2 className="font-bold text-[12px] tracking-wide text-slate-100 uppercase">
                {showTechDetails ? 'HISTORIAL DE EVENTOS Y RCA' : 'HISTORIAL DE AVISOS'}
              </h2>
            </div>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {snapshot.recent_events.length} registros
            </span>
          </div>

          <div className="flex-1 flex flex-col gap-2 overflow-hidden">
            {events.map((evt) => {
              const sc = severityColors(evt.severity);
              return (
                <article
                  key={evt.id}
                  className="flex-1 min-h-0 rounded-md bg-[#0E1422] border border-[#1F2A44] flex overflow-hidden"
                >
                  <div className={`w-1.5 shrink-0 ${sc.bar}`} />
                  <div className="flex-1 min-w-0 p-2 flex flex-col justify-between gap-1">
                    <div className="flex items-center justify-between gap-1.5 text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`px-1.5 py-px rounded text-[10px] font-extrabold ${sc.badge}`}>
                          {evt.severity === 'critical'
                            ? 'PELIGRO'
                            : evt.severity === 'warning'
                            ? 'AVISO'
                            : 'BIEN'}
                        </span>
                        <span className="font-bold text-slate-100 truncate">{evt.title}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px] tabular-nums">
                        {showTechDetails && (
                          <span className="px-1.5 py-px rounded bg-[#131A2A] border border-[#1F2A44] text-slate-200 font-bold">
                            RISK {evt.risk_score}
                          </span>
                        )}
                        <span className="text-slate-400">{formatTimeShort(evt.timestamp)}</span>
                      </div>
                    </div>

                    <p className="text-[11.5px] text-slate-200 leading-snug truncate">
                      {evt.description}
                    </p>

                    {evt.root_cause_analysis ? (
                      <div className="rounded bg-[#131A2A] border border-[#1F2A44]/80 px-2 py-1">
                        <div className="text-[11px] text-slate-300 leading-tight truncate">
                          <span className="font-bold text-[#7DD3FC] mr-1.5">
                            {showTechDetails ? 'RCA:' : 'Motivo:'}
                          </span>
                          {evt.root_cause_analysis.summary}
                        </div>
                        {showTechDetails && evt.root_cause_analysis.details.length > 0 && (
                          <div className="flex items-center gap-2 mt-1 overflow-hidden">
                            {evt.root_cause_analysis.details.slice(0, 2).map((d) => (
                              <span
                                key={`${evt.id}-${d.label}`}
                                className="font-mono text-[9.5px] text-slate-400 truncate"
                              >
                                <strong className="text-slate-300">{d.label}:</strong> {d.value}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[10.5px] text-slate-500">
                        Sin notas adicionales
                      </div>
                    )}
                  </div>
                </article>
              );
            })}

            {events.length === 0 && (
              <div className="flex-1 flex items-center justify-center text-[12.5px] text-slate-400">
                Sin avisos registrados recientemente.
              </div>
            )}
          </div>
        </section>

        {/* Grilla de estado de los 11 sensores (48% ancho) */}
        <section className="flex-1 min-w-0 h-[536px] rounded-lg bg-[#131A2A] border border-[#1F2A44] p-3 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Radio className="w-4 h-4 text-[#10B981]" />
              <h2 className="font-bold text-[12px] tracking-wide text-slate-100 uppercase">
                SALUD DE LOS 11 SENSORES
              </h2>
            </div>
            <span className="text-[11px] font-bold text-[#10B981] tabular-nums">
              {onlineSensors} de 11 activos
            </span>
          </div>

          {/* Grilla 3x4 = 11 sensores + 1 tarjeta resumen */}
          <div className="flex-1 grid grid-cols-3 grid-rows-4 gap-2 overflow-hidden">
            {sensors.map((sensor) => {
              const st = sensorStatusStyle(sensor.status);
              return (
                <div
                  key={sensor.sensor_id}
                  className={`rounded-md bg-[#0E1422] border p-2 flex flex-col justify-between ${st.border}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                      <span className="font-bold text-[11px] text-slate-100 truncate">
                        {showTechDetails ? sensor.sensor_id : sensor.label}
                      </span>
                    </div>
                    <span className={`px-1.5 py-px rounded text-[9px] font-extrabold shrink-0 ${st.pill}`}>
                      {st.label}
                    </span>
                  </div>

                  <div>
                    {showTechDetails && (
                      <div className="text-[9.5px] text-slate-400 truncate">{sensor.label}</div>
                    )}
                    <div
                      className={`font-mono font-extrabold text-[15px] leading-tight tabular-nums truncate mt-0.5 ${st.valueText}`}
                    >
                      {sensor.display_value}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[9.5px] text-slate-400 border-t border-[#1F2A44]/70 pt-1">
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

            {/* Celda 12: Resumen general de sensores */}
            <div className="rounded-md bg-[#11192C] border border-[#2D3E63] p-2 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[10.5px] text-[#7DD3FC]">RESUMEN</span>
                <Cpu className="w-3.5 h-3.5 text-[#7DD3FC]" />
              </div>
              <div>
                <div className="text-[10px] text-slate-400">
                  {showTechDetails ? 'Arduino UNO Q · V2' : 'Estado del equipo'}
                </div>
                <div
                  className={`font-bold text-[14px] mt-0.5 ${
                    faultSensors === 0 ? 'text-[#10B981]' : 'text-[#F59E0B]'
                  }`}
                >
                  {faultSensors === 0 ? 'Todo bien' : `${faultSensors} con aviso`}
                </div>
              </div>
              <div className="text-[9.5px] text-slate-400 border-t border-[#1F2A44] pt-1">
                {showTechDetails ? 'POLL 3s · 1024×600' : 'Tecla [I] ver códigos'}
              </div>
            </div>
          </div>
        </section>
      </main>
    );
  }
);

EventsDevicesView.displayName = 'EventsDevicesView';
