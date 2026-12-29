import { describe, expect, it } from 'vitest';
import type { Activity, Series } from './activity';
import { buildGrid, resample, type Axis, type Range } from './compare';
import { compareMetric, toJson } from './export';
import { metricsFor } from './metrics';

const START = Date.UTC(2026, 0, 1, 8) / 1000;

function ride(name: string, power: Series, startsAt = 0): Activity {
  const time = power.map((_, i) => i);
  const none = power.map(() => null);
  return {
    name,
    sport: 'cycling',
    start: new Date((START + startsAt) * 1000),
    time,
    clock: time.map((t) => START + startsAt + t),
    distance: none,
    metrics: { heartRate: none, cadence: none, power, speed: none },
    duration: 0,
    totalDistance: null,
    ascent: null,
    calories: null,
  };
}

function comparePower(a: Activity, b: Activity, axis: Axis = 'time', range?: Range) {
  const metric = metricsFor(false).find((m) => m.key === 'power')!;
  const grid = buildGrid([a, b], axis);
  const side = (activity: Activity) => ({
    activity,
    values: resample(activity, 'power', axis, grid),
  });
  return compareMetric({
    metric,
    axis,
    grid,
    range: range ?? [grid[0], grid[grid.length - 1]],
    reference: side(a),
    other: side(b),
  });
}

describe('compareMetric', () => {
  it('compares two power meters', () => {
    const result = comparePower(ride('tacx', [40, 40, 100, 100]), ride('favero', [44, 44, 110, 110]));
    expect(result).toMatchObject({
      metric: 'power',
      unit: 'W',
      alignedBy: 'time',
      range: { from: 0, to: 3 },
      reference: 'tacx',
      comparedWith: 'favero',
      summary: { averages: [70, 77], difference: 7, differencePercent: 10, correlation: 1 },
    });
    expect(result.bands).toEqual([
      { from: 0, to: 50, points: 2, averages: [40, 44], difference: 4, differencePercent: 10 },
      { from: 100, to: 150, points: 2, averages: [100, 110], difference: 10, differencePercent: 10 },
    ]);
    expect(result.points[2]).toEqual({ at: 2, values: [100, 110], difference: 10 });
  });

  it('exports only the visible range', () => {
    const result = comparePower(ride('a', [10, 20, 30, 40]), ride('b', [10, 20, 30, 40]), 'time', [1, 2]);
    expect(result.points.map((p) => p.at)).toEqual([1, 2]);
    expect(result.summary.averages).toEqual([25, 25]);
  });

  it('matches the same moments when aligned by clock', () => {
    const early = ride('early', [100, 200, 300, 400]);
    const late = ride('late', [200, 300, 400], 1);
    const { points, bands } = comparePower(early, late, 'clock');
    expect(points[0]).toEqual({
      at: '2026-01-01T08:00:00.000Z',
      values: [100, null],
      difference: null,
    });
    expect(bands.every((band) => band.difference === 0)).toBe(true);
  });

  it('has no numbers to give when there is nothing in common', () => {
    const { summary, bands } = comparePower(ride('a', [100, 100]), ride('b', [null, null]));
    expect(summary).toEqual({
      averages: [100, null],
      difference: null,
      differencePercent: null,
      correlation: null,
    });
    expect(bands).toEqual([]);
  });
});

it('writes valid JSON, with one line per point', () => {
  const result = comparePower(ride('a', [1, 2]), ride('b', [3, 4]));
  const json = toJson(result);
  expect(JSON.parse(json)).toEqual(result);
  expect(json).toContain('\n    {"at":0,"values":[1,3],"difference":2},\n');
});
