import type { Activity, Series } from './activity';
import { average, type Axis, type Range } from './compare';
import type { Metric } from './metrics';

interface Side {
  activity: Activity;
  /** Chart values on the grid. */
  values: Series;
}

interface Input {
  metric: Metric;
  axis: Axis;
  range: Range;
  grid: number[];
  reference: Side;
  other: Side;
}

type Pair<T> = [reference: T, other: T];
/** Seconds or metres from the start, or an ISO date when aligned by clock. */
type Position = number | string;

export interface Comparison {
  metric: string;
  unit: string;
  alignedBy: Axis;
  range: { from: Position; to: Position };
  reference: string;
  comparedWith: string;
  summary: {
    averages: Pair<number | null>;
    difference: number | null;
    differencePercent: number | null;
    correlation: number | null;
  };
  bands: {
    from: number;
    to: number;
    points: number;
    averages: Pair<number>;
    difference: number;
    differencePercent: number | null;
  }[];
  points: { at: Position; values: Pair<number | null>; difference: number | null }[];
}

/** One chart as data: differences are always the other activity minus the reference. */
export function compareMetric({ metric, axis, range, grid, reference, other }: Input): Comparison {
  const position = (x: number): Position =>
    axis === 'clock' ? new Date(Math.round(x) * 1000).toISOString() : round(x);

  const [from, to] = range;
  const points = grid.flatMap((x, i) =>
    x >= from && x <= to
      ? [{ at: x, values: [reference.values[i], other.values[i]] as Pair<number | null> }]
      : [],
  );
  const pairs = points
    .map((point) => point.values)
    .filter((pair): pair is Pair<number> => pair[0] != null && pair[1] != null);

  const averages = [reference, other].map(({ activity }) => {
    const value = average(activity, metric.key, axis, range);
    return value == null ? null : metric.toChart(value);
  }) as Pair<number | null>;

  return {
    metric: metric.label.toLowerCase().replaceAll(' ', '-'),
    unit: metric.exportUnit ?? metric.unit,
    alignedBy: axis,
    range: { from: position(from), to: position(to) },
    reference: reference.activity.name,
    comparedWith: other.activity.name,
    summary: {
      averages: averages.map(round) as Pair<number | null>,
      ...differences(averages),
      correlation: round(correlation(pairs)),
    },
    bands: bandsOf(pairs, metric.band),
    points: points.map(({ at, values }) => ({
      at: position(at),
      values: values.map(round) as Pair<number | null>,
      difference: differences(values).difference,
    })),
  };
}

/** Group the moments with both readings by the value of the reference. */
function bandsOf(pairs: Pair<number>[], size: number): Comparison['bands'] {
  const groups = new Map<number, Pair<number>[]>();
  for (const pair of pairs) {
    const from = Math.floor(pair[0] / size) * size;
    if (!groups.has(from)) groups.set(from, []);
    groups.get(from)!.push(pair);
  }
  return [...groups]
    .sort(([a], [b]) => a - b)
    .map(([from, group]) => {
      const averages: Pair<number> = [mean(group.map((p) => p[0])), mean(group.map((p) => p[1]))];
      const { difference, differencePercent } = differences(averages);
      return {
        from,
        to: from + size,
        points: group.length,
        averages: averages.map(round) as Pair<number>,
        difference: difference!,
        differencePercent,
      };
    });
}

function differences([reference, other]: Pair<number | null>) {
  if (reference == null || other == null) return { difference: null, differencePercent: null };
  const difference = other - reference;
  return {
    difference: round(difference),
    differencePercent: reference === 0 ? null : round((difference / reference) * 100),
  };
}

/** Pearson: 1 when both go up and down together, whatever the distance between them. */
function correlation(pairs: Pair<number>[]): number | null {
  const meanA = mean(pairs.map((p) => p[0]));
  const meanB = mean(pairs.map((p) => p[1]));
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (const [a, b] of pairs) {
    ab += (a - meanA) * (b - meanB);
    aa += (a - meanA) ** 2;
    bb += (b - meanB) ** 2;
  }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : null;
}

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

function round(value: number): number;
function round(value: number | null): number | null;
function round(value: number | null) {
  return value == null ? null : Math.round(value * 100) / 100;
}

/** Readable JSON, with one line per point: there are thousands. */
export function toJson({ points, ...head }: Comparison): string {
  const lines = points.map((point) => `    ${JSON.stringify(point)}`);
  const start = JSON.stringify(head, null, 2).replace(/\n}$/, '');
  return `${start},\n  "points": [\n${lines.join(',\n')}\n  ]\n}\n`;
}

export function saveJson(comparison: Comparison) {
  const { metric, reference, comparedWith } = comparison;
  const url = URL.createObjectURL(new Blob([toJson(comparison)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${metric}_${reference}_vs_${comparedWith}.json`;
  link.click();
  // Some browsers start the download after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
