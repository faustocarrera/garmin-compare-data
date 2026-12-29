import { useEffect, useRef, useState } from 'react';
import uPlot from 'uplot';
import type { Series } from './activity';
import type { Axis, Range } from './compare';
import { formatPosition, type Metric } from './metrics';

export interface Line {
  id: string;
  name: string;
  slot: number;
  values: Series;
}

interface Props {
  metric: Metric;
  axis: Axis;
  grid: number[];
  lines: Line[];
  /** Average of each line over the visible range, already formatted. */
  averages: string[];
  zoom: Range | null;
  onZoom: (range: Range | null) => void;
  dark: boolean;
  /** Missing when there are not exactly two activities to compare. */
  onExport?: () => void;
}

const HEIGHT = 210;
const TIME_TICKS = [1, 5, 10, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200];
const X_TICKS: Record<Axis, number[]> = {
  time: TIME_TICKS,
  clock: TIME_TICKS,
  distance: [10, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000],
};

export function Chart(props: Props) {
  const { metric, axis, grid, lines, averages, zoom, onZoom, dark, onExport } = props;
  const box = useRef<HTMLDivElement>(null);
  const plot = useRef<uPlot | null>(null);
  const zoomRef = useRef(zoom);
  const [hover, setHover] = useState<number | null>(null);
  zoomRef.current = zoom;

  useEffect(() => {
    const element = box.current!;
    const css = getComputedStyle(element);
    const color = (name: string) => css.getPropertyValue(name).trim();
    const axisStyle = {
      stroke: color('--text-secondary'),
      font: '12px system-ui, sans-serif',
      grid: { stroke: color('--grid'), width: 1 },
      ticks: { show: false },
    };

    const chart = new uPlot(
      {
        width: element.clientWidth,
        height: HEIGHT,
        legend: { show: false },
        scales: {
          x: { time: false, range: () => zoomRef.current ?? [grid[0], grid[grid.length - 1]] },
          y: {
            dir: metric.reversed ? -1 : 1,
            range: () => valueRange(lines, grid, zoomRef.current, !!metric.reversed),
          },
        },
        axes: [
          {
            ...axisStyle,
            size: 28,
            grid: { show: false },
            incrs: X_TICKS[axis],
            values: (_, ticks) =>
              ticks.map((x) =>
                axis === 'distance' ? `${+(x / 1000).toFixed(2)} km` : formatPosition(x, axis),
              ),
          },
          {
            ...axisStyle,
            size: 52,
            space: 32,
            ...(metric.ticks && { incrs: metric.ticks }),
            values: (_, ticks) => ticks.map((y) => (metric.reversed ? metric.format(y) : String(y))),
          },
        ],
        series: [
          {},
          ...lines.map((line) => ({
            stroke: color(`--series-${line.slot + 1}`),
            width: 2,
            points: { show: false },
          })),
        ],
        cursor: {
          y: false,
          drag: { x: true, y: false, setScale: false },
          sync: {
            key: 'workouts',
            scales: ['x', null],
            // Zoom goes through React, so only the crosshair is shared here.
            filters: { pub: (type) => type === 'mousemove' || type === 'mouseleave' },
          },
          bind: {
            dblclick: () => () => {
              onZoom(null);
              return null;
            },
          },
        },
        hooks: {
          setCursor: [(u) => setHover(u.cursor.idx ?? null)],
          setSelect: [
            (u) => {
              const { left, width } = u.select;
              if (width < 5) return;
              onZoom([u.posToVal(left, 'x'), u.posToVal(left + width, 'x')]);
              u.setSelect({ left: 0, top: 0, width: 0, height: 0 }, false);
            },
          ],
        },
      },
      [grid, ...lines.map((line) => line.values)],
      element,
    );
    plot.current = chart;
    setHover(null);

    const observer = new ResizeObserver(() =>
      chart.setSize({ width: element.clientWidth, height: HEIGHT }),
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      chart.destroy();
      plot.current = null;
    };
  }, [metric, axis, grid, lines, onZoom, dark]);

  useEffect(() => {
    const [min, max] = zoom ?? [grid[0], grid[grid.length - 1]];
    plot.current?.setScale('x', { min, max });
  }, [zoom, grid]);

  return (
    <section className="card" aria-label={`${metric.label} chart`}>
      <div className="chart-head">
        <h2>
          {metric.label} <span className="unit">{metric.unit}</span>
        </h2>
        <div className="readout">
          <span className="position">
            {hover == null ? 'Average' : formatPosition(grid[hover], axis)}
          </span>
          {lines.map((line, i) => {
            const value = hover == null ? null : line.values[hover];
            return (
              <span key={line.id} title={line.name}>
                <LineKey slot={line.slot} />
                <strong>
                  {hover == null ? averages[i] : value == null ? '–' : metric.format(value)}
                </strong>
              </span>
            );
          })}
          <button
            className="export"
            aria-label={`Export ${metric.label} as JSON`}
            title={onExport ? 'Save what the chart shows' : 'The export compares exactly two activities'}
            disabled={!onExport}
            onClick={onExport}
          >
            Export JSON
          </button>
        </div>
      </div>
      <div ref={box} />
    </section>
  );
}

export const LineKey = ({ slot }: { slot: number }) => (
  <i className="line-key" style={{ background: `var(--series-${slot + 1})` }} />
);

/** Fit the axis to the visible part. Pace drops its extremes: one short walk would flatten the rest. */
function valueRange(lines: Line[], grid: number[], zoom: Range | null, trim: boolean): Range {
  const values: number[] = [];
  for (const line of lines) {
    line.values.forEach((y, i) => {
      if (y != null && (!zoom || (grid[i] >= zoom[0] && grid[i] <= zoom[1]))) values.push(y);
    });
  }
  if (values.length === 0) return [0, 1];
  values.sort((a, b) => a - b);
  const cut = trim ? Math.floor(values.length * 0.02) : 0;
  const min = values[cut];
  const max = values[values.length - 1 - cut];
  const padding = (max - min) * 0.06 || 1;
  return [min >= 0 ? Math.max(0, min - padding) : min - padding, max + padding];
}
