import type { Severity } from '../types/sentinel';

export function formatTimeShort(isoOrTime: string | null | undefined): string {
  if (!isoOrTime) return '--:--:--';
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(isoOrTime.trim())) {
    return isoOrTime.trim().length === 5 ? `${isoOrTime.trim()}:00` : isoOrTime.trim();
  }
  const parsed = new Date(isoOrTime);
  if (Number.isNaN(parsed.getTime())) return isoOrTime.slice(0, 8);
  return parsed.toTimeString().slice(0, 8);
}

export function severityColors(severity: Severity): {
  text: string;
  bg: string;
  border: string;
  bar: string;
  badge: string;
  softBadge: string;
  label: string;
  humanLabel: string;
} {
  switch (severity) {
    case 'critical':
      return {
        text: 'text-[#DC2626]',
        bg: 'bg-[#FEF2F2]',
        border: 'border-[#FCA5A5]',
        bar: 'bg-gradient-to-r from-[#EF4444] to-[#DC2626]',
        badge: 'bg-[#EF4444] text-white',
        softBadge: 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]',
        label: 'CRÍTICO',
        humanLabel: 'PELIGRO',
      };
    case 'warning':
      return {
        text: 'text-[#D97706]',
        bg: 'bg-[#FFFBEB]',
        border: 'border-[#FCD34D]',
        bar: 'bg-gradient-to-r from-[#F59E0B] to-[#D97706]',
        badge: 'bg-[#F59E0B] text-white',
        softBadge: 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]',
        label: 'ALERTA',
        humanLabel: 'PRECAUCIÓN',
      };
    default:
      return {
        text: 'text-[#059669]',
        bg: 'bg-[#ECFDF5]',
        border: 'border-[#A7F3D0]',
        bar: 'bg-gradient-to-r from-[#10B981] via-[#0EA5E9] to-[#6366F1]',
        badge: 'bg-[#10B981] text-white',
        softBadge: 'bg-[#D1FAE5] text-[#047857] border border-[#A7F3D0]',
        label: 'NORMAL',
        humanLabel: 'TODO BIEN',
      };
  }
}

export function tempToSeverity(tempC: number, warnC = 35, critC = 42): Severity {
  if (tempC >= critC) return 'critical';
  if (tempC >= warnC) return 'warning';
  return 'normal';
}

const CAUSE_LABELS: Record<string, string> = {
  OPERACION_NORMAL: 'Todo funciona bien',
  CARGA_CPU_ROOT_ANOMALA: 'Programa exigente (Admin)',
  CARGA_CPU_ALTA: 'Mucho uso del procesador',
  TENDENCIA_TERMICA_ASCENDENTE: 'Temperatura en aumento',
  RECUPERACION_TERMICA: 'Enfriando el equipo',
  FALLO_REFRIGERACION: 'Revisar ventiladores',
  ANOMALIA_TERMICA: 'Calentamiento inusual',
};

export function humanizeCauseType(causeType: string): string {
  const key = causeType.trim().toUpperCase();
  if (CAUSE_LABELS[key]) return CAUSE_LABELS[key];
  const cleaned = causeType.replace(/_/g, ' ').toLowerCase();
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

const FRIENDLY_PROCESS_NAMES: Record<string, string> = {
  'zstd-backup-d': 'Respaldo de archivos',
  postgres: 'Base de datos',
  'sentinel-agent': 'Monitor Sentinel',
  uvicorn: 'Servidor de datos',
  'systemd-journald': 'Registro del sistema',
  nginx: 'Servidor web',
  sshd: 'Acceso remoto',
  chronyd: 'Reloj automático',
};

export function humanizeProcessName(processName: string): string {
  const key = processName.trim().toLowerCase();
  return FRIENDLY_PROCESS_NAMES[key] || processName;
}

export function humanizeTempTrend(deltaC: number): { text: string; color: string; bg: string } {
  if (deltaC > 0.3) return { text: '↑ Subiendo', color: 'text-[#B45309]', bg: 'bg-[#FEF3C7]' };
  if (deltaC < -0.3) return { text: '↓ Bajando', color: 'text-[#047857]', bg: 'bg-[#D1FAE5]' };
  return { text: '→ Estable', color: 'text-[#4338CA]', bg: 'bg-[#EEF2FF]' };
}

export function humanizeFanSpeed(rpm: number): { label: string; color: string; pillBg: string } {
  if (rpm < 500) return { label: '¡Detenido!', color: 'text-[#DC2626]', pillBg: 'bg-[#FEE2E2]' };
  if (rpm >= 2900) return { label: 'Máxima', color: 'text-[#B45309]', pillBg: 'bg-[#FEF3C7]' };
  if (rpm >= 2200) return { label: 'Alta', color: 'text-[#0369A1]', pillBg: 'bg-[#E0F2FE]' };
  return { label: 'Normal', color: 'text-[#047857]', pillBg: 'bg-[#D1FAE5]' };
}

export function humanizeVibration(status: Severity): { headline: string; sub: string } {
  if (status === 'critical') {
    return { headline: '¡Golpe detectado!', sub: 'Revisar el gabinete' };
  }
  if (status === 'warning') {
    return { headline: 'Vibración leve', sub: 'Movimiento inusual' };
  }
  return { headline: 'Sin golpes', sub: 'Equipo firme y estable' };
}
