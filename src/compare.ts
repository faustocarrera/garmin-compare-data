import type { Activity, MetricKey, Series } from './activity';

/** Time and distance count from the start of each activity. Clock is the real time of day. */
export type Axis = 'time' | 'distance' | 'clock';
export type Range = [from: number, to: number];

/** Longer silences are drawn as a gap instead of a line (smart recording skips a few seconds). */
const MAX_GAP_S = 10;
const GRID_STEP: Record<Axis, number> = { time: 1, distance: 10, clock: 1 };

const positions = (activity: Activity, axis: Axis): Series => activity[axis];

export function endOf(activity: Activity, axis: Axis): number {
  return positions(activity, axis).reduce<number>((max, x) => Math.max(max, x ?? 0), 0);
}

/** Positions shared by every activity: each second, or each 10 metres. */
export function buildGrid(activities: Activity[], axis: Axis): number[] {
  if (activities.length === 0) return [0];
  const start = axis === 'clock' ? Math.floor(Math.min(...activities.map((a) => a.clock[0]))) : 0;
  const end = Math.max(start, ...activities.map((a) => endOf(a, axis)));
  const step = GRID_STEP[axis];
  return Array.from({ length: Math.floor((end - start) / step) + 1 }, (_, i) => start + i * step);
}

/** Whether all the activities were being recorded at the same moment. */
export function overlap(activities: Activity[]): boolean {
  const lastStart = Math.max(...activities.map((a) => a.clock[0]));
  const firstEnd = Math.min(...activities.map((a) => endOf(a, 'clock')));
  return lastStart < firstEnd;
}

/** Put one metric on the shared grid, so that activities line up point by point. */
export function resample(activity: Activity, metric: MetricKey, axis: Axis, grid: number[]): Series {
  const xs = positions(activity, axis);
  const ys = activity.metrics[metric];
  // On the clock a pause is a gap; on the other axes it takes no room.
  const seconds = axis === 'clock' ? activity.clock : activity.time;
  const points: { x: number; y: number; t: number }[] = [];
  for (let i = 0; i < ys.length; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x != null && y != null) points.push({ x, y, t: seconds[i] });
  }

  let next = 0;
  return grid.map((x) => {
    while (next < points.length && points[next].x < x) next++;
    const b = points[next];
    if (!b) return null;
    if (b.x === x) return b.y;
    const a = points[next - 1];
    // The first sample often comes a second or a few metres after the start.
    if (!a) return b.t <= MAX_GAP_S && b.x - x <= GRID_STEP[axis] ? b.y : null;
    if (b.t - a.t > MAX_GAP_S) return null;
    return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
  });
}

/**
 * Average over part of an activity, weighted by time on both axes.
 * Speed is distance over time; cadence leaves out the moments with no movement.
 */
export function average(
  activity: Activity,
  metric: MetricKey,
  axis: Axis = 'time',
  [from, to]: Range = [0, Infinity],
): number | null {
  const { time, distance } = activity;
  const xs = positions(activity, axis);
  const ys = activity.metrics[metric];
  const inside: number[] = [];
  xs.forEach((x, i) => {
    if (x != null && x >= from && x <= to) inside.push(i);
  });

  if (metric === 'speed') {
    const withDistance = inside.filter((i) => distance[i] != null);
    if (withDistance.length > 1) {
      const first = withDistance[0];
      const last = withDistance[withDistance.length - 1];
      const seconds = time[last] - time[first];
      if (seconds > 0) return (distance[last]! - distance[first]!) / seconds;
    }
  }

  let sum = 0;
  let weights = 0;
  for (const i of inside) {
    const y = ys[i];
    if (y == null || (metric === 'cadence' && y === 0)) continue;
    const weight = i + 1 < time.length ? Math.min(time[i + 1] - time[i], MAX_GAP_S) : 1;
    sum += y * weight;
    weights += weight;
  }
  return weights > 0 ? sum / weights : null;
}

export function maximum(activity: Activity, metric: MetricKey): number | null {
  return activity.metrics[metric].reduce<number | null>(
    (max, y) => (y != null && (max == null || y > max) ? y : max),
    null,
  );
}

/** Even slices of a range, for the data table. */
export function splits([from, to]: Range, axis: Axis): Range[] {
  const span = to - from;
  const sizes = axis === 'distance' ? [100, 1000, 5000, 10000] : [60, 300, 600, 1800];
  const size = sizes.find((s) => span / s <= 25) ?? sizes[sizes.length - 1];
  const result: Range[] = [];
  for (let x = from; x < to; x += size) result.push([x, Math.min(x + size, to)]);
  return result;
}
