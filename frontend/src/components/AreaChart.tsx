import React, { useId } from 'react';

interface AreaChartProps {
  values: number[];
  labels?: string[];
  min: number;
  max: number;
  threshold?: number;
  thresholdLabel?: string;
  strokeStart: string;
  strokeEnd: string;
  fillTop: string;
  unit?: string;
  height?: number;
  isDark?: boolean;
}

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Gráfica de área suave SVG (sin librerías pesadas, óptima en Raspberry Pi 4).
 */
export const AreaChart: React.FC<AreaChartProps> = React.memo(
  ({
    values,
    labels,
    min,
    max,
    threshold,
    thresholdLabel,
    strokeStart,
    strokeEnd,
    fillTop,
    unit = '',
    height = 122,
    isDark = false,
  }) => {
    const uid = useId();
    const width = 460;
    const padLeft = 34;
    const padRight = 12;
    const padTop = 12;
    const padBottom = 20;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const safeVals = values.length > 1 ? values : [min, values[0] ?? min];
    const range = Math.max(1, max - min);

    const toY = (v: number) => {
      const ratio = Math.min(1, Math.max(0, (v - min) / range));
      return padTop + plotH - ratio * plotH;
    };

    const pts = safeVals.map((v, i) => ({
      x: padLeft + (i / (safeVals.length - 1)) * plotW,
      y: toY(v),
    }));

    const linePath = buildSmoothPath(pts);
    const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(
      1
    )} L ${pts[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

    const gridSteps = [max, min + range * 0.5, min];
    const thresholdY = threshold !== undefined ? toY(threshold) : null;
    const lastPt = pts[pts.length - 1];

    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full block overflow-visible"
        style={{ height }}
      >
        <defs>
          <linearGradient id={`line-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={strokeStart} />
            <stop offset="100%" stopColor={strokeEnd} />
          </linearGradient>
          <linearGradient id={`fill-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={fillTop} stopOpacity={isDark ? 0.38 : 0.28} />
            <stop offset="100%" stopColor={fillTop} stopOpacity={0.0} />
          </linearGradient>
        </defs>

        {/* Líneas guía horizontales */}
        {gridSteps.map((gv, idx) => {
          const y = toY(gv);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke={isDark ? '#252C50' : '#E8EEF8'}
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="9.5"
                fill={isDark ? '#64748B' : '#94A3B8'}
                fontFamily="monospace"
              >
                {Math.round(gv)}
                {unit}
              </text>
            </g>
          );
        })}

        {/* Línea de límite seguro */}
        {thresholdY !== null && (
          <g>
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={thresholdY}
              y2={thresholdY}
              stroke="#EF4444"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              opacity={0.75}
            />
            {thresholdLabel && (
              <text
                x={width - padRight}
                y={thresholdY - 4}
                textAnchor="end"
                fontSize="9"
                fontWeight="700"
                fill="#EF4444"
              >
                {thresholdLabel}
              </text>
            )}
          </g>
        )}

        {/* Área degradada + curva */}
        <path d={areaPath} fill={`url(#fill-${uid})`} />
        <path
          d={linePath}
          fill="none"
          stroke={`url(#line-${uid})`}
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* Punto vivo actual */}
        <circle cx={lastPt.x} cy={lastPt.y} r="6" fill={strokeEnd} opacity="0.22" />
        <circle
          cx={lastPt.x}
          cy={lastPt.y}
          r="3.5"
          fill={strokeEnd}
          stroke={isDark ? '#151932' : '#FFFFFF'}
          strokeWidth="1.8"
        />

        {/* Etiquetas de tiempo */}
        {labels && labels.length >= 2 && (
          <>
            <text
              x={padLeft}
              y={height - 4}
              fontSize="9"
              fill={isDark ? '#64748B' : '#94A3B8'}
              fontFamily="monospace"
            >
              {labels[0]}
            </text>
            <text
              x={padLeft + plotW / 2}
              y={height - 4}
              textAnchor="middle"
              fontSize="9"
              fill={isDark ? '#64748B' : '#94A3B8'}
              fontFamily="monospace"
            >
              {labels[Math.floor(labels.length / 2)]}
            </text>
            <text
              x={width - padRight}
              y={height - 4}
              textAnchor="end"
              fontSize="9"
              fill={isDark ? '#64748B' : '#94A3B8'}
              fontFamily="monospace"
            >
              Ahora
            </text>
          </>
        )}
      </svg>
    );
  }
);

AreaChart.displayName = 'AreaChart';
