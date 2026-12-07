import React, { useId } from 'react';

interface MetricRingProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  startColor: string;
  endColor: string;
  isDark?: boolean;
  centerLabel?: string;
  label: string;
  sublabel?: string;
}

/**
 * Anillo circular SVG moderno con degradado frío (inspirado en las referencias).
 */
export const MetricRing: React.FC<MetricRingProps> = React.memo(
  ({
    value,
    max = 100,
    size = 64,
    strokeWidth = 6,
    startColor,
    endColor,
    isDark = false,
    centerLabel,
    label,
    sublabel,
  }) => {
    const gradId = useId();
    const clamped = Math.min(max, Math.max(0, value));
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (clamped / max) * circumference;

    return (
      <div className="flex flex-col items-center justify-center gap-1.5">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90 block">
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={startColor} />
                <stop offset="100%" stopColor={endColor} />
              </linearGradient>
            </defs>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={isDark ? '#242B4D' : '#E7EDF8'}
              strokeWidth={strokeWidth}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
            <span
              className={`font-mono font-extrabold tabular-nums ${
                size >= 64 ? 'text-[14px]' : 'text-[11.5px]'
              } ${isDark ? 'text-white' : 'text-[#1E1B4B]'}`}
            >
              {centerLabel ?? `${Math.round(clamped)}%`}
            </span>
          </div>
        </div>
        <div className="text-center leading-tight">
          <div
            className={`text-[11px] font-bold ${isDark ? 'text-slate-200' : 'text-slate-700'}`}
          >
            {label}
          </div>
          {sublabel && (
            <div className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              {sublabel}
            </div>
          )}
        </div>
      </div>
    );
  }
);

MetricRing.displayName = 'MetricRing';
