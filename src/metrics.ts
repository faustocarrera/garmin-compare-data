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
  /** Width of the bands in the export, in chart values. */
  band: number;
  /** Unit in the export, when the values there are not written like on the chart. */
  exportUnit?: string;
}

const whole = (value: number) => String(Math.round(value));
const same = (value: number) => value;

/** Slower than this is standing still, which has no useful pace. */
const MIN_PACE_SPEED = 1000 / (20 * 60);

export function metricsFor(onFoot: boolean): Metric[] {
  return [
    { key: 'heartRate', label: 'Heart rate', unit: 'bpm', toChart: same, format: whole, band: 10 },
    onFoot
      ? {
          key: 'speed',
          label: 'Pace',
          unit: '/km',
          toChart: (v) => (v >= MIN_PACE_SPEED ? 1000 / v : null),
          format: formatPace,
          reversed: true,
          ticks: [5, 10, 15, 30, 60, 120, 300],
          band: 30,
          exportUnit: 's/km',
        }
      : {
          key: 'speed',
          label: 'Speed',
          unit: 'km/h',
          toChart: (v) => v * 3.6,
          format: (v) => v.toFixed(1),
          band: 5,
        },
    {
      key: 'cadence',
      label: 'Cadence',
      unit: onFoot ? 'spm' : 'rpm',
      toChart: same,
      format: whole,
      band: 10,
    },
    { key: 'power', label: 'Power', unit: 'W', toChart: same, format: whole, band: 50 },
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

/** Seconds since 1970 as the local time of day. */
export function formatClock(seconds: number): string {
  const date = new Date(Math.round(seconds) * 1000);
  return [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(':');
}

/** Date of a workout, with the time of day when another one started on the same date. */
export function formatStart(start: Date, all: Date[]): string {
  const date = start.toLocaleDateString();
  const sameDate = all.filter((other) => other.toLocaleDateString() === date);
  return sameDate.length > 1 ? `${date} ${formatClock(start.getTime() / 1000)}` : date;
}

export function formatPosition(x: number, axis: Axis): string {
  if (axis === 'distance') return formatKm(x);
  return axis === 'clock' ? formatClock(x) : formatTime(x);
}

export function formatDelta(delta: number, format: (value: number) => string): string {
  const text = format(Math.abs(delta));
  if (!/[1-9]/.test(text)) return '0';
  return `${delta > 0 ? '+' : '−'}${text}`;
}
