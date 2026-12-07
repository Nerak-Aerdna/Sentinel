import React from 'react';
import {
  Activity,
  Bell,
  Clock,
  Cpu,
  Flame,
  Info,
  LayoutDashboard,
  Moon,
  PauseCircle,
  RefreshCw,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { CoolingProfile, Severity, ThemeMode, ViewId } from '../types/sentinel';
import { severityColors } from '../utils/formatters';

interface SidebarProps {
  activeView: ViewId;
  theme: ThemeMode;
  isOnline: boolean;
  isDemoMode: boolean;
  forceDemoSpike: boolean;
  coolingMode: CoolingProfile;
  globalRiskLevel: Severity;
  alertCount: number;
  autoRotate: boolean;
  rotationPausedByCritical: boolean;
  rotationSecondsLeft: number;
  isMuted: boolean;
  showTechDetails: boolean;
  clockText: string;
  onSelectView: (v: ViewId) => void;
  onToggleTheme: () => void;
  onToggleTechDetails: () => void;
  onToggleRotate: () => void;
  onToggleMute: () => void;
  onToggleDemo: () => void;
  onToggleDemoSpike: () => void;
}

export const Sidebar: React.FC<SidebarProps> = React.memo(
  ({
    activeView,
    theme,
    isOnline,
    isDemoMode,
    forceDemoSpike,
    coolingMode,
    globalRiskLevel,
    alertCount,
    autoRotate,
    rotationPausedByCritical,
    rotationSecondsLeft,
    isMuted,
    showTechDetails,
    clockText,
    onSelectView,
    onToggleTheme,
    onToggleTechDetails,
    onToggleRotate,
    onToggleMute,
    onToggleDemo,
    onToggleDemoSpike,
  }) => {
    const isDark = theme === 'dark';
    const riskStyle = severityColors(globalRiskLevel);

    const navItems: Array<{
      id: ViewId;
      label: string;
      icon: React.ReactNode;
      badge?: number;
    }> = [
      { id: 1, label: 'Resumen', icon: <LayoutDashboard className="w-4 h-4" /> },
      { id: 2, label: 'Programas', icon: <Cpu className="w-4 h-4" /> },
      {
        id: 3,
        label: 'Avisos',
        icon: <Bell className="w-4 h-4" />,
        badge: alertCount > 0 ? alertCount : undefined,
      },
    ];

    return (
      <aside
        className={`w-[170px] shrink-0 h-[600px] flex flex-col justify-between p-3 border-r transition-colors ${
          isDark
            ? 'bg-[#101326] border-[#23294B] text-slate-100'
            : 'bg-white border-[#E2E8F4] text-slate-800'
        }`}
      >
        {/* Bloque superior: Marca + Estado + Navegación */}
        <div className="space-y-3">
          {/* Logo oficial Sentinel */}
          <div className="flex items-center gap-2.5 px-1 pt-0.5">
            <div className="w-9 h-9 rounded-xl bg-white p-1 border border-[#E2E8F4] shadow-sm shrink-0 flex items-center justify-center">
              <img
                src="/sentinel-logo.jpg"
                alt="Sentinel Debian"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0 leading-tight">
              <div
                className={`font-extrabold text-[13.5px] tracking-wide ${
                  isDark ? 'text-white' : 'text-[#1E1B4B]'
                }`}
              >
                SENTINEL
              </div>
              <div className="text-[10px] font-semibold text-[#7C3AED]">Monitor V2.0</div>
            </div>
          </div>

          {/* Pastilla de estado general */}
          <div
            className={`rounded-xl px-2.5 py-2 flex items-center justify-between border ${
              globalRiskLevel === 'critical'
                ? 'bg-[#EF4444] text-white border-[#DC2626] animate-noc-pulse'
                : globalRiskLevel === 'warning'
                ? isDark
                  ? 'bg-[#F59E0B]/20 text-[#FCD34D] border-[#F59E0B]/40'
                  : 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]'
                : isDark
                ? 'bg-[#10B981]/15 text-[#6EE7B7] border-[#10B981]/30'
                : 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              <span className="text-[11px] font-extrabold tracking-wide">
                {riskStyle.humanLabel}
              </span>
            </div>
            <span className="text-[9.5px] font-bold opacity-85">
              {coolingMode === 'AUTOMÁTICO' ? 'AUTO' : coolingMode}
            </span>
          </div>

          {/* Navegación clicable */}
          <nav className="space-y-1" aria-label="Menú principal">
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[12px] font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#6D28D9] via-[#4F46E5] to-[#0EA5E9] text-white shadow-md shadow-indigo-500/20'
                      : isDark
                      ? 'text-slate-300 hover:bg-[#1B2040]'
                      : 'text-slate-600 hover:bg-[#F3F6FC] hover:text-[#4F46E5]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold tabular-nums ${
                        active
                          ? 'bg-white/25 text-white'
                          : 'bg-[#EF4444] text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Separador */}
          <div className={`h-px ${isDark ? 'bg-[#23294B]' : 'bg-[#EDF1F8]'}`} />

          {/* Controles rápidos para ratón y teclado */}
          <div className="space-y-1.5">
            <div
              className={`px-1 text-[9.5px] font-bold uppercase tracking-wider ${
                isDark ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              Controles
            </div>

            <button
              type="button"
              onClick={onToggleTechDetails}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                showTechDetails
                  ? 'bg-[#EDE9FE] border-[#C4B5FD] text-[#5B21B6]'
                  : isDark
                  ? 'bg-[#171B36] border-[#252C52] text-slate-300 hover:border-[#4F46E5]'
                  : 'bg-[#F8FAFE] border-[#E6ECF7] text-slate-600 hover:border-[#C7D2FE]'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5" />
                <span>Detalle técnico</span>
              </span>
              <span className="font-mono text-[9.5px] opacity-70">I</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                isDark
                  ? 'bg-[#171B36] border-[#252C52] text-slate-200 hover:border-[#38BDF8]'
                  : 'bg-[#F8FAFE] border-[#E6ECF7] text-slate-600 hover:border-[#C7D2FE]'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {isDark ? <Sun className="w-3.5 h-3.5 text-[#F59E0B]" /> : <Moon className="w-3.5 h-3.5 text-[#6D28D9]" />}
                <span>{isDark ? 'Tema Claro' : 'Tema Oscuro'}</span>
              </span>
              <span className="font-mono text-[9.5px] opacity-70">L</span>
            </button>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onToggleRotate}
                title="Rotación automática cada 15s (Tecla R)"
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer ${
                  rotationPausedByCritical
                    ? 'bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]'
                    : autoRotate
                    ? 'bg-[#D1FAE5] border-[#A7F3D0] text-[#047857]'
                    : isDark
                    ? 'bg-[#171B36] border-[#252C52] text-slate-300'
                    : 'bg-[#F8FAFE] border-[#E6ECF7] text-slate-600'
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

              <button
                type="button"
                onClick={onToggleMute}
                title="Silenciar o activar audio HDMI (Tecla M)"
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10.5px] font-bold border transition-colors cursor-pointer ${
                  isMuted
                    ? isDark
                      ? 'bg-[#171B36] border-[#252C52] text-slate-500'
                      : 'bg-slate-100 border-slate-200 text-slate-400'
                    : isDark
                    ? 'bg-[#171B36] border-[#252C52] text-[#7DD3FC]'
                    : 'bg-[#E0F2FE] border-[#BAE6FD] text-[#0369A1]'
                }`}
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{isMuted ? 'Mudo' : 'Audio'}</span>
              </button>
            </div>

            {isDemoMode && (
              <button
                type="button"
                onClick={onToggleDemoSpike}
                title="Probar alerta térmica e IA al instante (Tecla T)"
                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                  forceDemoSpike
                    ? 'bg-[#EF4444] border-[#DC2626] text-white'
                    : isDark
                    ? 'bg-[#F59E0B]/15 border-[#F59E0B]/40 text-[#FCD34D]'
                    : 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{forceDemoSpike ? 'Quitar pico' : 'Simular alerta'}</span>
                </span>
                <span className="font-mono text-[9.5px] opacity-80">T</span>
              </button>
            )}
          </div>
        </div>

        {/* Pie: Conexión, Demo y Reloj */}
        <div
          className={`pt-2.5 border-t space-y-1.5 ${
            isDark ? 'border-[#23294B]' : 'border-[#EDF1F8]'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isOnline
                  ? 'bg-[#D1FAE5] text-[#047857]'
                  : isDark
                  ? 'bg-[#EF4444]/20 text-[#FCA5A5]'
                  : 'bg-[#FEE2E2] text-[#B91C1C]'
              }`}
            >
              {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              {isOnline ? 'En línea' : 'Sin señal'}
            </span>

            {isDemoMode && (
              <button
                type="button"
                onClick={onToggleDemo}
                className="px-1.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] text-[9.5px] font-extrabold cursor-pointer"
                title="Alternar Modo Demo (Tecla D)"
              >
                DEMO
              </button>
            )}
          </div>

          <div
            className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-[12px] font-bold tabular-nums ${
              isDark ? 'bg-[#171B36] text-slate-200' : 'bg-[#F3F6FC] text-[#1E1B4B]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-[#7C3AED]" />
            <span>{clockText}</span>
          </div>
        </div>
      </aside>
    );
  }
);

Sidebar.displayName = 'Sidebar';
