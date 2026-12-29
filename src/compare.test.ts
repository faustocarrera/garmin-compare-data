import { describe, expect, it } from 'vitest';
import type { Activity, Series } from './activity';
import { average, buildGrid, overlap, resample, splits } from './compare';
import { formatDelta, formatPace, formatTime } from './metrics';

function activity(time: number[], distance: Series, heartRate: Series, cadence: Series = []): Activity {
  const none = time.map(() => null);
  return {
    name: 'test',
    sport: 'running',
    start: new Date(0),
    time,
    clock: time.map((t) => 1000 + t),
    distance,
    metrics: { heartRate, cadence, power: none, speed: none },
    duration: 0,
    totalDistance: null,
    ascent: null,
    calories: null,
  };
}

describe('resample', () => {
  it('fills the seconds that smart recording skips', () => {
    const a = activity([0, 4], [0, 20], [100, 120]);
    expect(resample(a, 'heartRate', 'time', [0, 1, 2, 3, 4, 5])).toEqual([100, 105, 110, 115, 120, null]);
  });

  it('leaves a gap when readings are missing for long', () => {
    const a = activity([0, 1, 20, 21], [0, 5, 100, 105], [100, 100, 150, 150]);
    expect(resample(a, 'heartRate', 'time', [1, 10, 20])).toEqual([100, null, 150]);
  });

  it('lines up by distance, also after standing still', () => {
    const a = activity([0, 2, 5, 7], [0, 10, 10, 20], [100, 110, 90, 120]);
    expect(resample(a, 'heartRate', 'distance', [0, 10, 15, 20])).toEqual([100, 110, 105, 120]);
  });
});

it('builds a grid as long as the longest activity', () => {
  const short = activity([0, 2], [0, 10], [1, 1]);
  const long = activity([0, 4], [0, 25], [1, 1]);
  expect(buildGrid([short, long], 'time')).toEqual([0, 1, 2, 3, 4]);
  expect(buildGrid([short, long], 'distance')).toEqual([0, 10, 20]);
});

describe('clock', () => {
  const early = activity([0, 1, 2, 3], [0, 1, 2, 3], [100, 101, 102, 103]);
  const late = { ...activity([0, 1, 2], [0, 1, 2], [102, 103, 104]), clock: [1002, 1003, 1004] };

  it('lines up activities that started at different moments', () => {
    const grid = buildGrid([late, early], 'clock');
    expect(grid).toEqual([1000, 1001, 1002, 1003, 1004]);
    expect(resample(early, 'heartRate', 'clock', grid)).toEqual([100, 101, 102, 103, null]);
    expect(resample(late, 'heartRate', 'clock', grid)).toEqual([null, null, 102, 103, 104]);
  });

  it('shows a pause as a gap', () => {
    const paused = { ...activity([0, 1, 2], [0, 1, 2], [100, 100, 100]), clock: [1000, 1001, 1060] };
    expect(resample(paused, 'heartRate', 'clock', [1001, 1030, 1060])).toEqual([100, null, 100]);
  });

  it('needs activities recorded at the same moment', () => {
    expect(overlap([early, late])).toBe(true);
    expect(overlap([early, { ...late, clock: [2000, 2001, 2002] }])).toBe(false);
  });
});

describe('average', () => {
  it('weights by time and skips missing readings', () => {
    const a = activity([0, 1, 4, 5], [0, 1, 4, 5], [100, 140, null, 140]);
    expect(average(a, 'heartRate')).toBe((100 * 1 + 140 * 3 + 140 * 1) / 5);
  });

  it('leaves out zero cadence', () => {
    const a = activity([0, 1, 2], [0, 1, 2], [1, 1, 1], [170, 0, 170]);
    expect(average(a, 'cadence')).toBe(170);
  });

  it('gives speed as distance over time, in a range on either axis', () => {
    const a = activity([0, 10, 20], [0, 20, 60], [1, 1, 1]);
    expect(average(a, 'speed')).toBe(3);
    expect(average(a, 'speed', 'time', [10, 20])).toBe(4);
    expect(average(a, 'speed', 'distance', [0, 20])).toBe(2);
  });
});

it('cuts a range into splits', () => {
  expect(splits([0, 150], 'time')).toEqual([[0, 60], [60, 120], [120, 150]]);
  expect(splits([0, 5000], 'distance')).toHaveLength(5);
});

it('formats values', () => {
  expect(formatPace(299.7)).toBe('5:00');
  expect(formatTime(3755)).toBe('1:02:35');
  expect(formatDelta(-15, formatPace)).toBe('−0:15');
  expect(formatDelta(0.2, (v) => v.toFixed(0))).toBe('0');
});
