import React from 'react';
import { Globe, HardDrive, ShieldAlert, Terminal } from 'lucide-react';
import type { DashboardSnapshot } from '../types/sentinel';
import { humanizeProcessName } from '../utils/formatters';

interface AuditViewProps {
  snapshot: DashboardSnapshot;
  showTechDetails: boolean;
}

export const AuditView: React.FC<AuditViewProps> = React.memo(({ snapshot, showTechDetails }) => {
  const processes = snapshot.top_processes.slice(0, 9);
  const connections = snapshot.external_connections.slice(0, 6);
  const rootCount = snapshot.top_processes.filter((p) => p.is_root).length;
  const unusualCount = snapshot.external_connections.filter((c) => c.is_unusual).length;

  return (
    <main className="h-[556px] w-[1024px] p-[10px] flex gap-[10px] overflow-hidden bg-[#0B0F19]">
      {/* Tabla expandida de programas (64% ancho) */}
      <section className="w-[644px] shrink-0 h-[536px] rounded-lg bg-[#131A2A] border border-[#1F2A44] p-3 flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="font-bold text-[12.5px] tracking-wide text-slate-100 uppercase">
              {showTechDetails
                ? `AUDITORÍA COMPLETA DE PROCESOS (${snapshot.source_host})`
                : 'PROGRAMAS EN EJECUCIÓN'}
            </h2>
          </div>
          <div className="flex items-center gap-2 text-[10.5px] font-semibold">
            <span className="px-2 py-0.5 rounded bg-[#0E1422] border border-[#1F2A44] text-slate-300 tabular-nums">
              Procesador {snapshot.host_telemetry.cpu_percent.toFixed(0)}%
            </span>
            <span className="px-2 py-0.5 rounded bg-[#0E1422] border border-[#1F2A44] text-slate-300 tabular-nums">
              Memoria {snapshot.host_telemetry.mem_percent.toFixed(0)}%
            </span>
            <span className="px-2 py-0.5 rounded bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FCA5A5] tabular-nums">
              {showTechDetails ? `ROOT: ${rootCount}` : `Admin: ${rootCount}`}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[10px] font-semibold text-slate-400 border-b border-[#1F2A44] uppercase">
                {showTechDetails && <th className="py-1.5 w-[48px] font-mono">PID</th>}
                <th className="py-1.5 w-[142px]">PROGRAMA</th>
                <th className="py-1.5 w-[104px]">{showTechDetails ? 'USUARIO' : 'PERMISOS'}</th>
                <th className="py-1.5">¿QUÉ ESTÁ HACIENDO?</th>
                <th className="py-1.5 w-[56px] text-right">CPU</th>
                <th className="py-1.5 w-[54px] text-right">MEM</th>
                {showTechDetails && <th className="py-1.5 w-[64px] text-right font-mono">I/O MB</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F2A44]/60 text-[11.5px]">
              {processes.map((proc) => {
                const hot = proc.cpu_percent >= 50;
                const warm = proc.cpu_percent >= 25;
                const totalIo = proc.io_read_mb + proc.io_write_mb;
                return (
                  <tr
                    key={`${proc.pid}-${proc.process_name}`}
                    className={hot ? 'bg-[#EF4444]/10' : ''}
                  >
                    {showTechDetails && (
                      <td className="py-2 font-mono text-slate-400 tabular-nums">{proc.pid}</td>
                    )}
                    <td className="py-2 font-bold text-slate-100 truncate max-w-[140px]">
                      {showTechDetails ? proc.process_name : humanizeProcessName(proc.process_name)}
                    </td>
                    <td className="py-2">
                      {showTechDetails ? (
                        <div className="flex items-center gap-1 font-mono text-[11px]">
                          <span className="text-slate-300 truncate max-w-[54px]">
                            {proc.username}
                          </span>
                          {proc.is_root && (
                            <span className="px-1 py-px rounded bg-[#EF4444] text-white text-[9px] font-extrabold">
                              ROOT
                            </span>
                          )}
                        </div>
                      ) : proc.is_root ? (
                        <span className="px-1.5 py-0.5 rounded bg-[#EF4444] text-white text-[10px] font-extrabold">
                          Admin
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Sistema</span>
                      )}
                    </td>
                    <td className="py-2 pr-2 text-[11.5px] text-slate-300 truncate max-w-[215px]">
                      {proc.purpose_inferred || 'Tarea interna del servidor'}
                    </td>
                    <td
                      className={`py-2 text-right font-mono font-bold tabular-nums ${
                        hot ? 'text-[#EF4444]' : warm ? 'text-[#F59E0B]' : 'text-[#10B981]'
                      }`}
                    >
                      {proc.cpu_percent.toFixed(0)}%
                    </td>
                    <td className="py-2 text-right font-mono text-slate-200 tabular-nums">
                      {proc.mem_percent.toFixed(0)}%
                    </td>
                    {showTechDetails && (
                      <td className="py-2 text-right font-mono text-slate-400 tabular-nums">
                        {totalIo.toFixed(1)}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pt-2 border-t border-[#1F2A44] flex items-center justify-between text-[10.5px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5 text-slate-400" />
            Mostrando los {processes.length} programas con mayor actividad
          </span>
          <span>Encendido hace {snapshot.host_telemetry.uptime_human}</span>
        </div>
      </section>

      {/* Panel de conexiones a internet (36% ancho) */}
      <section className="flex-1 min-w-0 h-[536px] rounded-lg bg-[#131A2A] border border-[#1F2A44] p-3 flex flex-col">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-[#F59E0B]" />
            <h2 className="font-bold text-[12px] tracking-wide text-slate-100 uppercase">
              CONEXIONES A INTERNET
            </h2>
          </div>
          <span
            className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${
              unusualCount > 0
                ? 'bg-[#EF4444] text-white'
                : 'bg-[#10B981]/20 text-[#10B981]'
            }`}
          >
            {unusualCount > 0 ? `${unusualCount} SOSPECHOSA` : 'SIN RIESGO'}
          </span>
        </div>

        {/* Resumen rápido */}
        <div className="grid grid-cols-2 gap-2 mb-2.5">
          <div className="bg-[#0E1422] border border-[#1F2A44] rounded px-2.5 py-1.5">
            <div className="text-[10px] font-semibold text-slate-400 uppercase">SALIDAS ACTIVAS</div>
            <div className="font-mono font-bold text-[20px] text-slate-100 tabular-nums">
              {snapshot.external_connections.length}
            </div>
          </div>
          <div className="bg-[#0E1422] border border-[#1F2A44] rounded px-2.5 py-1.5">
            <div className="text-[10px] font-semibold text-slate-400 uppercase">SEGURIDAD RED</div>
            <div
              className={`font-bold text-[18px] leading-snug ${
                unusualCount > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'
              }`}
            >
              {unusualCount > 0 ? 'Revisar' : 'Segura'}
            </div>
          </div>
        </div>

        {/* Lista de conexiones externas/inusuales */}
        <div className="flex-1 flex flex-col gap-2 overflow-hidden">
          {connections.map((conn) => (
            <div
              key={conn.id}
              className={`rounded-md bg-[#0E1422] border p-2.5 flex flex-col gap-1 ${
                conn.is_unusual ? 'border-[#EF4444]/70' : 'border-[#1F2A44]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11.5px]">
                <div className="flex items-center gap-1.5 min-w-0">
                  {conn.is_unusual && <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />}
                  <span className="font-bold text-slate-100 truncate">
                    {showTechDetails ? conn.process_name : humanizeProcessName(conn.process_name)}
                  </span>
                  {showTechDetails && (
                    <span className="font-mono text-[10.5px] text-slate-400 shrink-0">
                      #{conn.pid}
                    </span>
                  )}
                </div>
                <span
                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-extrabold shrink-0 ${
                    conn.is_unusual
                      ? 'bg-[#EF4444] text-white'
                      : 'bg-[#F59E0B]/20 text-[#F59E0B]'
                  }`}
                >
                  {conn.is_unusual ? 'REVISAR' : 'EXTERNA'}
                </span>
              </div>

              <div className="font-mono text-[12px] font-bold text-[#7DD3FC] tabular-nums">
                {conn.remote_addr}
                {showTechDetails && conn.remote_port ? `:${conn.remote_port}` : ''}
                {showTechDetails && (
                  <span className="ml-2 text-[10px] text-slate-400 font-normal">
                    {conn.protocol} · {conn.state}
                  </span>
                )}
              </div>

              {conn.flag_reason && (
                <div className="text-[11.5px] text-slate-300 leading-tight line-clamp-2">
                  {conn.flag_reason}
                </div>
              )}
            </div>
          ))}

          {connections.length === 0 && (
            <div className="flex-1 rounded bg-[#0E1422] border border-[#1F2A44] flex flex-col items-center justify-center text-center p-4">
              <Globe className="w-7 h-7 text-[#10B981] mb-2 opacity-80" />
              <div className="text-[12.5px] font-bold text-[#10B981]">
                Sin conexiones sospechosas
              </div>
              <div className="text-[11.5px] text-slate-400 mt-1">
                Solo hay comunicación normal dentro de tu red local.
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
});

AuditView.displayName = 'AuditView';
