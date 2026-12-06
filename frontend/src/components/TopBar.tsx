import React from 'react';
import {
  Clock,
  Fan,
  Info,
  PauseCircle,
  RefreshCw,
  Shield,
  ShieldAlert,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { CoolingProfile, Severity, ViewId } from '../types/sentinel';
import { severityColors } from '../utils/formatters';

interface TopBarProps {
  isOnline: boolean;
  isDemoMode: boolean;
  clockText: string;
  coolingMode: CoolingProfile;
  globalRiskLevel: Severity;
  globalRiskScore: number;
  activeView: ViewId;
  autoRotate: boolean;
  rotationPausedByCritical: boolean;
  rotationSecondsLeft: number;
  isMuted: boolean;
  showTechDetails: boolean;
  onSelectView: (v: ViewId) => void;
  onToggleRotate: () => void;
  onToggleMute: () => void;
  onToggleTechDetails: () => void;
  onToggleDemo: () => void;
}

const VIEW_TABS: Array<{ id: ViewId; label: string }> = [
  { id: 1, label: '1 Resumen' },
  { id: 2, label: '2 Programas' },
  { id: 3, label: '3 Historial' },
];

export const TopBar: React.FC<TopBarProps> = React.memo(
  ({
    isOnline,
    isDemoMode,
    clockText,
    coolingMode,
    globalRiskLevel,
    globalRiskScore,
    activeView,
    autoRotate,
    rotationPausedByCritical,
    rotationSecondsLeft,
    isMuted,
    showTechDetails,
    onSelectView,
    onToggleRotate,
    onToggleMute,
    onToggleTechDetails,
    onToggleDemo,
  }) => {
    const riskStyle = severityColors(globalRiskLevel);

    const coolingTone =
      coolingMode === 'TURBO'
        ? 'border-[#EF4444]/60 bg-[#EF4444]/15 text-[#FCA5A5]'
        : coolingMode === 'AUTOMÁTICO'
        ? 'border-[#38BDF8]/50 bg-[#38BDF8]/10 text-[#7DD3FC]'
        : coolingMode === 'ECO'
        ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#6EE7B7]'
        : 'border-[#1F2A44] bg-[#131A2A] text-slate-200';

    const coolingShort = coolingMode === 'AUTOMÁTICO' ? 'AUTO' : coolingMode;

    return (
      <header className="h-[44px] w-[1024px] shrink-0 bg-[#0E1422] border-b border-[#1F2A44] px-2.5 flex items-center justify-between gap-1.5 overflow-hidden">
        {/* Identidad + selector de vistas */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 shrink-0">
            {globalRiskLevel === 'critical' ? (
              <ShieldAlert className="w-4 h-4 text-[#EF4444] animate-noc-pulse" />
            ) : (
              <Shield className="w-4 h-4 text-[#10B981]" />
            )}
            <span className="font-sans font-extrabold text-[13px] tracking-wide text-slate-100 whitespace-nowrap">
              SENTINEL <span className="text-slate-400 font-semibold">V2</span>
            </span>
          </div>

          <div className="h-4 w-px bg-[#1F2A44] shrink-0" />

          {/* Pestañas de vistas (teclas 1, 2, 3 o ←/→) */}
          <nav className="flex items-center gap-1 shrink-0" aria-label="Vistas del monitor">
            {VIEW_TABS.map((tab) => {
              const active = activeView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectView(tab.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#2563EB] text-white border border-[#3B82F6]'
                      : 'bg-[#131A2A] text-slate-400 border border-[#1F2A44] hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Estado general, ventilación, detalle, rotación, audio y hora */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Conectado / Sin conexión */}
          <div
            className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-bold whitespace-nowrap ${
              isOnline
                ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#10B981]'
                : 'border-[#EF4444]/50 bg-[#EF4444]/15 text-[#EF4444]'
            }`}
          >
            {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            <span>{isOnline ? 'En línea' : 'Sin señal'}</span>
          </div>

          {/* MODO DEMO badge */}
          {isDemoMode && (
            <button
              type="button"
              onClick={onToggleDemo}
              title="Tecla D: salir/entrar a Modo Demo · Tecla T: simular alerta térmica"
              className="px-1.5 py-0.5 rounded border border-[#F59E0B]/70 bg-[#F59E0B]/20 text-[#F59E0B] text-[10.5px] font-bold whitespace-nowrap"
            >
              DEMO
            </button>
          )}

          {/* Perfil de ventilación */}
          <div
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10.5px] font-bold whitespace-nowrap ${coolingTone}`}
            title={`Modo de ventilación: ${coolingMode}`}
          >
            <Fan className="w-3 h-3" />
            <span>{coolingShort}</span>
          </div>

          {/* Toggle de Detalle Técnico (tecla I) */}
          <button
            type="button"
            onClick={onToggleTechDetails}
            title="Tecla I: mostrar u ocultar datos técnicos (sensores, PID, códigos)"
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
              showTechDetails
                ? 'border-[#38BDF8]/70 bg-[#38BDF8]/20 text-[#7DD3FC]'
                : 'border-[#1F2A44] bg-[#131A2A] text-slate-400 hover:text-slate-200'
            }`}
          >
            <Info className="w-3 h-3" />
            <span>Detalle [I]</span>
          </button>

          {/* Rotación automática (R) */}
          <button
            type="button"
            onClick={onToggleRotate}
            title="Tecla R: alternar rotación automática cada 15 segundos"
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10.5px] font-semibold whitespace-nowrap ${
              rotationPausedByCritical
                ? 'border-[#EF4444]/60 bg-[#EF4444]/15 text-[#FCA5A5]'
                : autoRotate
                ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#6EE7B7]'
                : 'border-[#1F2A44] bg-[#131A2A] text-slate-400'
            }`}
          >
            {rotationPausedByCritical ? (
              <>
                <PauseCircle className="w-3 h-3" />
                <span>Pausa</span>
              </>
            ) : autoRotate ? (
              <>
                <RefreshCw className="w-3 h-3" />
                <span className="tabular-nums">{rotationSecondsLeft}s</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3 h-3 opacity-60" />
                <span>Fija</span>
              </>
            )}
          </button>

          {/* Audio HDMI (M) */}
          <button
            type="button"
            onClick={onToggleMute}
            title="Tecla M: silenciar o activar avisos de sonido"
            className={`p-1 rounded border ${
              isMuted
                ? 'border-[#1F2A44] bg-[#131A2A] text-slate-500'
                : 'border-[#1F2A44] bg-[#131A2A] text-slate-200'
            }`}
            aria-label={isMuted ? 'Sonido silenciado' : 'Sonido activo'}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          {/* Estado Global Humano */}
          <div
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-extrabold tracking-wide whitespace-nowrap ${
              riskStyle.badge
            } ${globalRiskLevel === 'critical' ? 'animate-noc-pulse' : ''}`}
          >
            <span>{riskStyle.humanLabel}</span>
            {showTechDetails && (
              <span className="font-mono text-[10px] tabular-nums opacity-90">
                ({globalRiskScore})
              </span>
            )}
          </div>

          {/* Reloj */}
          <div className="flex items-center gap-1 pl-1.5 border-l border-[#1F2A44] font-mono text-[12.5px] font-bold text-slate-100 tabular-nums whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>{clockText}</span>
          </div>
        </div>
      </header>
    );
  }
);

TopBar.displayName = 'TopBar';
