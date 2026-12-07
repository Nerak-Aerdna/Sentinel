import React from 'react';
import {
  AlertTriangle,
  Check,
  DoorOpen,
  Fan,
  Flame,
  ShieldAlert,
  Thermometer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DashboardSnapshot, ThemeMode } from '../types/sentinel';
import { humanizeProcessName } from '../utils/formatters';

interface CriticalAlertModalProps {
  snapshot: DashboardSnapshot;
  theme: ThemeMode;
  isMuted: boolean;
  onDismiss: () => void;
  onToggleMute: () => void;
}

export const CriticalAlertModal: React.FC<CriticalAlertModalProps> = React.memo(
  ({ snapshot, theme, isMuted, onDismiss, onToggleMute }) => {
    const isDark = theme === 'dark';
    const isTempCrit = snapshot.server_temp_c >= snapshot.threshold_crit_c;
    const anyDoorOpen = snapshot.door_front_open || snapshot.door_rear_open;
    const isImpact = snapshot.vibration_status === 'critical';
    const latestCrit = snapshot.recent_events.find((e) => e.severity === 'critical');

    const headline = anyDoorOpen
      ? '¡Puerta del gabinete abierta!'
      : isImpact
      ? '¡Golpe fuerte detectado en el equipo!'
      : isTempCrit
      ? `¡Temperatura peligrosa: ${snapshot.server_temp_c.toFixed(1)}°C!`
      : latestCrit?.title || '¡Situación grave detectada!';

    const description =
      snapshot.thermal_diagnosis.severity === 'critical'
        ? snapshot.thermal_diagnosis.summary
        : latestCrit?.description ||
          'El sistema ha detectado una condición grave que requiere atención inmediata.';

    return (
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="critical-alert-title"
        className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-6"
      >
        <div
          className={`w-full max-w-[620px] rounded-2xl overflow-hidden border-2 border-[#EF4444] shadow-2xl ${
            isDark ? 'bg-[#151932] text-white' : 'bg-white text-slate-800'
          }`}
        >
          {/* Cabecera roja de emergencia */}
          <div className="bg-gradient-to-r from-[#DC2626] via-[#EF4444] to-[#B91C1C] px-5 py-3.5 flex items-center justify-between text-white">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center animate-noc-pulse">
                <ShieldAlert className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-[10.5px] font-extrabold uppercase tracking-widest text-white/90">
                  Alerta grave · Atención inmediata
                </div>
                <h2 id="critical-alert-title" className="text-[18px] font-extrabold leading-tight">
                  {headline}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-bold">
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 animate-noc-pulse" />}
              <span>{isMuted ? 'Silenciado' : 'Alarma sonora'}</span>
            </div>
          </div>

          {/* Cuerpo claro y humano */}
          <div className="p-5 space-y-4">
            <p className={`text-[14.5px] leading-relaxed font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
              {description}
            </p>

            {/* Tarjetas resumen de lo que pasó */}
            <div className="grid grid-cols-3 gap-2.5">
              <div
                className={`rounded-xl border p-3 ${
                  isDark ? 'bg-[#101326] border-[#252C52]' : 'bg-[#FEF2F2] border-[#FECACA]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#EF4444] uppercase">
                  <Thermometer className="w-3.5 h-3.5" />
                  <span>Temperatura</span>
                </div>
                <div className="font-mono font-extrabold text-[22px] text-[#EF4444] tabular-nums mt-0.5">
                  {snapshot.server_temp_c.toFixed(1)}°C
                </div>
              </div>

              <div
                className={`rounded-xl border p-3 ${
                  isDark ? 'bg-[#101326] border-[#252C52]' : 'bg-[#F8FAFE] border-[#E6ECF7]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#6D28D9] uppercase">
                  <Flame className="w-3.5 h-3.5" />
                  <span>Causa principal</span>
                </div>
                <div className={`font-bold text-[13px] truncate mt-1 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  {anyDoorOpen ? (
                    <span className="inline-flex items-center gap-1 text-[#EF4444]">
                      <DoorOpen className="w-3.5 h-3.5" />
                      Puerta abierta
                    </span>
                  ) : snapshot.thermal_diagnosis.responsible_process ? (
                    humanizeProcessName(snapshot.thermal_diagnosis.responsible_process)
                  ) : (
                    'Sobrecarga térmica'
                  )}
                </div>
              </div>

              <div
                className={`rounded-xl border p-3 ${
                  isDark ? 'bg-[#101326] border-[#252C52]' : 'bg-[#F8FAFE] border-[#E6ECF7]'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-[#0284C7] uppercase">
                  <Fan className="w-3.5 h-3.5" />
                  <span>Acción automática</span>
                </div>
                <div className={`font-bold text-[13px] mt-1 ${isDark ? 'text-white' : 'text-slate-800'}`}>
                  Ventiladores: {snapshot.cooling_mode}
                </div>
              </div>
            </div>

            {snapshot.thermal_diagnosis.recommendation && (
              <div
                className={`rounded-xl border px-3.5 py-2.5 flex items-start gap-2 text-[12px] ${
                  isDark
                    ? 'bg-[#F59E0B]/10 border-[#F59E0B]/30 text-[#FDE68A]'
                    : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Recomendación:</strong> {snapshot.thermal_diagnosis.recommendation}
                </span>
              </div>
            )}

            {/* Botones de acción (ratón o teclado) */}
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onToggleMute}
                className={`px-4 py-2 rounded-xl text-[12.5px] font-bold border flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-[#1B2040] border-[#2D3563] text-slate-200 hover:bg-[#232A52]'
                    : 'bg-[#F3F6FC] border-[#CBD5E1] text-slate-700 hover:bg-[#E2E8F0]'
                }`}
              >
                {isMuted ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{isMuted ? 'Activar sonido [M]' : 'Silenciar sonido [M]'}</span>
              </button>

              <button
                type="button"
                onClick={onDismiss}
                className="px-5 py-2 rounded-xl text-[12.5px] font-extrabold bg-gradient-to-r from-[#DC2626] to-[#EF4444] text-white shadow-md hover:opacity-95 flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Entendido [Esc]</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

CriticalAlertModal.displayName = 'CriticalAlertModal';
