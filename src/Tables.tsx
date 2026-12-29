import type { Activity } from './activity';
import { average, maximum, splits, type Axis, type Range } from './compare';
import { LineKey } from './Chart';
import { formatDelta, formatKm, formatPosition, formatStart, formatTime, type Metric } from './metrics';

export interface Entry {
  id: string;
  /** Color slot. It stays with the activity when others are removed. */
  slot: number;
  activity: Activity;
}

interface ActivityProps {
  entry: Entry;
  entries: Entry[];
}

/** An activity goes by its date. The file name is in the tooltip. */
export const ActivityDate = ({ entry, entries }: ActivityProps) => (
  <span title={entry.activity.name}>
    {formatStart(entry.activity.start, entries.map((e) => e.activity.start))}
  </span>
);

const ActivityHead = ({ entry, entries }: ActivityProps) => (
  <th scope="col">
    <LineKey slot={entry.slot} />
    <ActivityDate entry={entry} entries={entries} />
  </th>
);

export function averageText(activity: Activity, metric: Metric, axis?: Axis, range?: Range): string {
  const value = chartAverage(activity, metric, axis, range);
  return value == null ? '–' : metric.format(value);
}

function chartAverage(activity: Activity, metric: Metric, axis?: Axis, range?: Range) {
  const value = average(activity, metric.key, axis, range);
  return value == null ? null : metric.toChart(value);
}

interface Row {
  label: string;
  unit?: string;
  value: (activity: Activity) => number | null;
  format: (value: number) => string;
}

export function SummaryTable({ entries, metrics }: { entries: Entry[]; metrics: Metric[] }) {
  const whole = (value: number) => String(Math.round(value));
  const rows: Row[] = [
    { label: 'Time', value: (a) => a.duration, format: formatTime },
    { label: 'Distance', value: (a) => a.totalDistance, format: formatKm },
    ...metrics.flatMap((metric): Row[] => {
      const { label, unit, format, key } = metric;
      const rowsOfMetric: Row[] = [
        { label: `Average ${label.toLowerCase()}`, unit, format, value: (a) => chartAverage(a, metric) },
      ];
      if (key === 'heartRate' || key === 'power') {
        const value = (a: Activity) => maximum(a, key);
        rowsOfMetric.push({ label: `Max ${label.toLowerCase()}`, unit, format, value });
      }
      return rowsOfMetric;
    }),
    { label: 'Ascent', unit: 'm', value: (a) => a.ascent, format: whole },
    { label: 'Calories', unit: 'kcal', value: (a) => a.calories, format: whole },
  ];
  const showDifference = entries.length === 2;

  return (
    <section className="card scroll">
      <h2>Whole activity</h2>
      <table>
        <thead>
          <tr>
            <td />
            {entries.map((entry) => (
              <ActivityHead key={entry.id} entry={entry} entries={entries} />
            ))}
            {showDifference && <th scope="col">Difference</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, unit, value, format }) => {
            const values = entries.map((entry) => value(entry.activity));
            if (values.every((v) => v == null)) return null;
            const [first, second] = values;
            return (
              <tr key={label}>
                <th scope="row">
                  {label} {unit && <span className="unit">{unit}</span>}
                </th>
                {values.map((v, i) => (
                  <td key={entries[i].id}>{v == null ? '–' : format(v)}</td>
                ))}
                {showDifference && (
                  <td>{first == null || second == null ? '–' : formatDelta(second - first, format)}</td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

interface SplitsProps {
  entries: Entry[];
  metrics: Metric[];
  axis: Axis;
  range: Range;
}

/** The charts as numbers: averages for each slice of the visible range. */
export function SplitsTable({ entries, metrics, axis, range }: SplitsProps) {
  return (
    <table>
      <thead>
        <tr>
          <td />
          {metrics.map((metric) => (
            <th key={metric.key} scope="colgroup" colSpan={entries.length}>
              {metric.label} <span className="unit">{metric.unit}</span>
            </th>
          ))}
        </tr>
        <tr>
          <th scope="col">From</th>
          {metrics.map((metric) =>
            entries.map((entry) => (
              <ActivityHead key={metric.key + entry.id} entry={entry} entries={entries} />
            )),
          )}
        </tr>
      </thead>
      <tbody>
        {splits(range, axis).map((slice) => (
          <tr key={slice[0]}>
            <th scope="row">{formatPosition(slice[0], axis)}</th>
            {metrics.map((metric) =>
              entries.map((entry) => (
                <td key={metric.key + entry.id}>
                  {averageText(entry.activity, metric, axis, slice)}
                </td>
              )),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
