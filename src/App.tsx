import { useCallback, useEffect, useMemo, useState, type DragEvent } from 'react';
import { isOnFoot, readFile } from './activity';
import { Chart, LineKey, type Line } from './Chart';
import { buildGrid, overlap, resample, type Axis, type Range } from './compare';
import { compareMetric, saveJson } from './export';
import { metricsFor, type Metric } from './metrics';
import { ActivityDate, averageText, SplitsTable, SummaryTable, type Entry } from './Tables';

const MAX_ACTIVITIES = 8;
const AXIS_LABELS: Record<Axis, string> = { time: 'Time', distance: 'Distance', clock: 'Clock' };
const AXIS_HINTS: Record<Axis, string> = {
  time: 'Every workout starts at 0:00, without pauses',
  distance: 'Every workout starts at 0 km',
  clock: 'Real time of day, for one workout recorded by several devices',
};

export function App() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [axis, setAxis] = useState<Axis>('time');
  const [zoom, setZoom] = useState<Range | null>(null);
  const [dragging, setDragging] = useState(false);
  const [showSplits, setShowSplits] = useState(false);
  const dark = useDarkMode();

  const addFiles = useCallback(async (files: File[]) => {
    const problems: string[] = [];
    const read = await Promise.all(
      files.map(async (file) => {
        try {
          return await readFile(file);
        } catch (error) {
          problems.push(`${file.name}: ${error instanceof Error ? error.message : error}`);
          return [];
        }
      }),
    );
    const activities = read.flat();
    setEntries((current) => {
      const next = [...current];
      for (const activity of activities) {
        const slot = freeSlot(next);
        if (slot == null) break;
        next.push({ id: crypto.randomUUID(), slot, activity });
      }
      return next;
    });
    setErrors(problems);
    if (activities.length > 0) setZoom(null);
  }, []);

  const remove = (id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
    setZoom(null);
  };

  const changeAxis = (next: Axis) => {
    setAxis(next);
    setZoom(null);
  };

  const hasDistance = entries.some((e) => e.activity.distance.some((d) => d != null));
  const available: Record<Axis, boolean> = {
    time: true,
    distance: hasDistance,
    clock: overlap(entries.map((e) => e.activity)),
  };
  const shownAxis = available[axis] ? axis : 'time';
  const sports = new Set(entries.map((e) => e.activity.sport));
  const onFoot = entries.length > 0 && entries.every((e) => isOnFoot(e.activity));

  const metrics = useMemo(
    () =>
      metricsFor(onFoot).filter(({ key }) =>
        entries.some((e) => e.activity.metrics[key].some((v) => v != null)),
      ),
    [entries, onFoot],
  );
  const grid = useMemo(
    () => buildGrid(entries.map((e) => e.activity), shownAxis),
    [entries, shownAxis],
  );
  const lines = useMemo(
    () =>
      metrics.map((metric) =>
        entries.map(
          ({ id, slot, activity }): Line => ({
            id,
            slot,
            name: activity.name,
            values: resample(activity, metric.key, shownAxis, grid).map((v) =>
              v == null ? null : metric.toChart(v),
            ),
          }),
        ),
      ),
    [entries, metrics, shownAxis, grid],
  );
  const range: Range = zoom ?? [grid[0], grid[grid.length - 1]];

  const exportMetric = (metric: Metric, [first, second]: Line[]) => {
    const activities = entries.map((e) => e.activity);
    saveJson(
      compareMetric({
        metric,
        axis: shownAxis,
        range,
        grid,
        reference: { activity: activities[0], values: first.values },
        other: { activity: activities[1], values: second.values },
      }),
    );
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void addFiles([...event.dataTransfer.files]);
  };

  return (
    <main
      className={dragging ? 'dragging' : ''}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={drop}
    >
      <h1>Workout compare</h1>

      <label className={entries.length > 0 ? 'drop compact' : 'drop'}>
        <input
          type="file"
          multiple
          accept=".fit,.zip"
          onChange={(event) => {
            void addFiles([...(event.target.files ?? [])]);
            event.target.value = '';
          }}
        />
        <strong>{entries.length > 0 ? 'Add more files' : 'Drop two or more workouts here'}</strong>
        <span>or click to choose .fit files, or the .zip from Garmin Connect</span>
      </label>

      {errors.length > 0 && (
        <ul className="notice" role="alert">
          {errors.map((error) => (
            <li key={error}>⚠ {error}</li>
          ))}
        </ul>
      )}
      {entries.length === MAX_ACTIVITIES && (
        <p className="notice">⚠ {MAX_ACTIVITIES} activities is the most that fit on a chart.</p>
      )}
      {sports.size > 1 && (
        <p className="notice">⚠ These are different sports, so the comparison may not mean much.</p>
      )}

      {entries.length > 0 && (
        <>
          <SummaryTable entries={entries} metrics={metrics} />

          <div className="toolbar">
            <div className="switch" role="group" aria-label="Align by">
              {(['time', 'distance', 'clock'] as const).map((option) => (
                <button
                  key={option}
                  aria-pressed={shownAxis === option}
                  disabled={!available[option]}
                  title={AXIS_HINTS[option]}
                  onClick={() => changeAxis(option)}
                >
                  {AXIS_LABELS[option]}
                </button>
              ))}
            </div>
            {zoom ? (
              <button onClick={() => setZoom(null)}>Reset zoom</button>
            ) : (
              <span className="hint">Drag on a chart to zoom</span>
            )}
            <ul className="legend">
              {entries.map((entry) => (
                <li key={entry.id}>
                  <LineKey slot={entry.slot} />
                  <ActivityDate entry={entry} entries={entries} />
                  <button
                    aria-label={`Remove ${entry.activity.name}`}
                    onClick={() => remove(entry.id)}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {metrics.map((metric, m) => (
            <Chart
              key={metric.key}
              metric={metric}
              axis={shownAxis}
              grid={grid}
              lines={lines[m]}
              averages={entries.map((e) => averageText(e.activity, metric, shownAxis, range))}
              zoom={zoom}
              onZoom={setZoom}
              dark={dark}
              onExport={
                entries.length === 2 ? () => exportMetric(metric, lines[m]) : undefined
              }
            />
          ))}

          <details
            className="card scroll"
            open={showSplits}
            onToggle={(event) => setShowSplits(event.currentTarget.open)}
          >
            <summary>Splits as a table</summary>
            {showSplits && (
              <SplitsTable entries={entries} metrics={metrics} axis={shownAxis} range={range} />
            )}
          </details>
        </>
      )}
    </main>
  );
}

function freeSlot(entries: Entry[]): number | null {
  for (let slot = 0; slot < MAX_ACTIVITIES; slot++) {
    if (!entries.some((entry) => entry.slot === slot)) return slot;
  }
  return null;
}

function useDarkMode(): boolean {
  const [query] = useState(() => matchMedia('(prefers-color-scheme: dark)'));
  const [dark, setDark] = useState(query.matches);
  useEffect(() => {
    const update = () => setDark(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, [query]);
  return dark;
}
