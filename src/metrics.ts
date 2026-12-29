import type { MetricKey } from './activity';
import type { Axis } from './compare';

export interface Metric {
  key: MetricKey;
  label: string;
  unit: string;
  /** From the stored value to the one on the chart. */
  toChart: (value: number) => number | null;
  /** Format a chart value, without its unit. */
  format: (value: number) => string;
  /** Lower is better, so the axis is turned upside down. */
  reversed?: boolean;
  ticks?: number[];
}

const whole = (value: number) => String(Math.round(value));
const same = (value: number) => value;

/** Slower than this is standing still, which has no useful pace. */
const MIN_PACE_SPEED = 1000 / (20 * 60);

export function metricsFor(onFoot: boolean): Metric[] {
  return [
    { key: 'heartRate', label: 'Heart rate', unit: 'bpm', toChart: same, format: whole },
    onFoot
      ? {
          key: 'speed',
          label: 'Pace',
          unit: '/km',
          toChart: (v) => (v >= MIN_PACE_SPEED ? 1000 / v : null),
          format: formatPace,
          reversed: true,
          ticks: [5, 10, 15, 30, 60, 120, 300],
        }
      : {
          key: 'speed',
          label: 'Speed',
          unit: 'km/h',
          toChart: (v) => v * 3.6,
          format: (v) => v.toFixed(1),
        },
    { key: 'cadence', label: 'Cadence', unit: onFoot ? 'spm' : 'rpm', toChart: same, format: whole },
    { key: 'power', label: 'Power', unit: 'W', toChart: same, format: whole },
  ];
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Seconds per km as m:ss. */
export function formatPace(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${pad(s % 60)}`;
}

export function formatTime(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

export const formatKm = (metres: number) => `${(metres / 1000).toFixed(2)} km`;

export const formatPosition = (x: number, axis: Axis) =>
  axis === 'time' ? formatTime(x) : formatKm(x);

export function formatDelta(delta: number, format: (value: number) => string): string {
  const text = format(Math.abs(delta));
  if (!/[1-9]/.test(text)) return '0';
  return `${delta > 0 ? '+' : '−'}${text}`;
}
