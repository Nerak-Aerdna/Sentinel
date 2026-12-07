import React, { useId } from 'react';
import type { Severity } from '../types/sentinel';

interface PulseWaveProps {
  vibrationG: number;
  status: Severity;
  isDark?: boolean;
}

/**
 * Onda de pulso/estabilidad inspirada en el latido morado del logo oficial de Sentinel.
 */
export const PulseWave: React.FC<PulseWaveProps> = React.memo(
  ({ vibrationG, status, isDark = false }) => {
    const uid = useId();
    const amp = status === 'critical' ? 16 : status === 'warning' ? 11 : Math.max(4, Math.min(9, vibrationG * 90));
    const mid = 22;

    const path = [
      `M 4 ${mid}`,
      `L 32 ${mid}`,
      `L 40 ${mid - amp * 0.45}`,
      `L 48 ${mid + amp * 0.65}`,
      `L 58 ${mid - amp}`,
      `L 68 ${mid + amp * 0.85}`,
      `L 76 ${mid}`,
      `L 116 ${mid}`,
      `L 124 ${mid - amp * 0.35}`,
      `L 132 ${mid + amp * 0.5}`,
      `L 142 ${mid - amp * 0.9}`,
      `L 151 ${mid + amp * 0.6}`,
      `L 159 ${mid}`,
      `L 196 ${mid}`,
    ].join(' ');

    const c1 = status === 'critical' ? '#EF4444' : status === 'warning' ? '#F59E0B' : '#7C3AED';
    const c2 = status === 'critical' ? '#DC2626' : status === 'warning' ? '#D97706' : '#0EA5E9';

    return (
      <svg viewBox="0 0 200 44" className="w-full h-[40px] block">
        <defs>
          <linearGradient id={`pulse-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={c1} />
            <stop offset="100%" stopColor={c2} />
          </linearGradient>
        </defs>
        <line
          x1="4"
          x2="196"
          y1={mid}
          y2={mid}
          stroke={isDark ? '#252C50' : '#E8EEF8'}
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <path
          d={path}
          fill="none"
          stroke={`url(#pulse-${uid})`}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
);

PulseWave.displayName = 'PulseWave';
