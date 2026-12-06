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
  label: string;
  humanLabel: string;
} {
  switch (severity) {
    case 'critical':
      return {
        text: 'text-[#EF4444]',
        bg: 'bg-[#EF4444]/15',
        border: 'border-[#EF4444]/60',
        bar: 'bg-[#EF4444]',
        badge: 'bg-[#EF4444] text-white',
        label: 'CRÍTICO',
        humanLabel: 'PELIGRO',
      };
    case 'warning':
      return {
        text: 'text-[#F59E0B]',
        bg: 'bg-[#F59E0B]/15',
        border: 'border-[#F59E0B]/55',
        bar: 'bg-[#F59E0B]',
        badge: 'bg-[#F59E0B] text-[#0B0F19]',
        label: 'ALERTA',
        humanLabel: 'PRECAUCIÓN',
      };
    default:
      return {
        text: 'text-[#10B981]',
        bg: 'bg-[#10B981]/15',
        border: 'border-[#10B981]/45',
        bar: 'bg-[#10B981]',
        badge: 'bg-[#10B981] text-[#0B0F19]',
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

export function humanizeTempTrend(deltaC: number): { text: string; color: string } {
  if (deltaC > 0.3) return { text: '↑ Subiendo', color: 'text-[#F59E0B]' };
  if (deltaC < -0.3) return { text: '↓ Bajando', color: 'text-[#10B981]' };
  return { text: '→ Estable', color: 'text-slate-400' };
}

export function humanizeFanSpeed(rpm: number): { label: string; color: string } {
  if (rpm < 500) return { label: '¡Detenido!', color: 'text-[#EF4444]' };
  if (rpm >= 2900) return { label: 'Máxima', color: 'text-[#F59E0B]' };
  if (rpm >= 2200) return { label: 'Alta', color: 'text-[#38BDF8]' };
  return { label: 'Normal', color: 'text-[#10B981]' };
}

export function humanizeVibration(status: Severity): { headline: string; sub: string } {
  if (status === 'critical') {
    return { headline: '¡Golpe detectado!', sub: 'Revisar gabinete' };
  }
  if (status === 'warning') {
    return { headline: 'Vibración leve', sub: 'Movimiento inusual' };
  }
  return { headline: 'Sin golpes', sub: 'Equipo estable' };
}
