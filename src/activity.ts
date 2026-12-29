import { Decoder, Stream } from '@garmin/fitsdk';
import { unzipSync } from 'fflate';

export type MetricKey = 'heartRate' | 'cadence' | 'power' | 'speed';
export type Series = (number | null)[];

export interface Activity {
  name: string;
  sport: string;
  start: Date;
  /** Seconds since the start for each sample, with pauses taken out. */
  time: number[];
  /** Real time of each sample, in seconds since 1970. */
  clock: number[];
  /** Metres since the start for each sample. Never goes down. */
  distance: Series;
  /** bpm, rpm (spm on foot), watts and m/s. A missing reading is null, never 0. */
  metrics: Record<MetricKey, Series>;
  duration: number;
  totalDistance: number | null;
  ascent: number | null;
  calories: number | null;
}

const FOOT_SPORTS = new Set(['running', 'walking', 'hiking']);
export const isOnFoot = (activity: Activity) => FOOT_SPORTS.has(activity.sport);

/** Read a dropped file. Garmin Connect exports the original FIT file inside a zip. */
export async function readFile(file: File): Promise<Activity[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!/\.zip$/i.test(file.name)) return [parseFit(bytes, file.name)];

  const entries = Object.entries(unzipSync(bytes, { filter: (f) => /\.fit$/i.test(f.name) }));
  if (entries.length === 0) throw new Error('the zip has no FIT file inside');
  return entries.map(([name, data]) => parseFit(data, name));
}

export function parseFit(bytes: Uint8Array, name: string): Activity {
  // Copy: the SDK reads the whole underlying buffer, which can be larger than the view.
  const stream = Stream.fromArrayBuffer(bytes.slice().buffer);
  if (!Decoder.isFIT(stream)) throw new Error('not a FIT file');

  const { messages } = new Decoder(stream).read();
  const session = messages.sessionMesgs?.[0];
  const sport = String(session?.sport ?? messages.sportMesgs?.[0]?.sport ?? 'unknown');
  const pauses = findPauses(messages.eventMesgs ?? []);

  const records = (messages.recordMesgs ?? [])
    .flatMap((r) => (r.timestamp ? [{ ...r, ms: toMs(r.timestamp) }] : []))
    .filter((r) => !pauses.some((p) => r.ms > p.from && r.ms < p.to))
    .sort((a, b) => a.ms - b.ms);
  if (records.length === 0) throw new Error('no data points in the file');

  const startMs = records[0].ms;
  const time = records.map((r) => (r.ms - startMs - pausedBefore(pauses, startMs, r.ms)) / 1000);

  let furthest = 0;
  const distance = records.map((r) => {
    if (r.distance == null) return null;
    return (furthest = Math.max(furthest, r.distance));
  });

  // On foot, FIT counts the steps of one leg.
  const cadenceFactor = FOOT_SPORTS.has(sport) ? 2 : 1;

  return {
    name: name.replace(/^.*\//, '').replace(/\.fit$/i, ''),
    sport,
    start: new Date(startMs),
    time,
    clock: records.map((r) => r.ms / 1000),
    distance,
    metrics: {
      heartRate: records.map((r) => r.heartRate || null),
      cadence: records.map((r) =>
        r.cadence == null ? null : (r.cadence + (r.fractionalCadence ?? 0)) * cadenceFactor,
      ),
      power: records.map((r) => r.power ?? null),
      speed: records.map((r) => r.enhancedSpeed ?? r.speed ?? null),
    },
    duration: session?.totalTimerTime ?? time[time.length - 1],
    totalDistance: session?.totalDistance ?? (furthest || null),
    ascent: session?.totalAscent ?? null,
    calories: session?.totalCalories ?? null,
  };
}

interface Pause {
  from: number;
  to: number;
}

function findPauses(events: { timestamp?: unknown; event?: unknown; eventType?: unknown }[]): Pause[] {
  const pauses: Pause[] = [];
  let stoppedAt: number | null = null;
  for (const e of events) {
    if (e.event !== 'timer' || !e.timestamp) continue;
    const ms = toMs(e.timestamp);
    if (e.eventType === 'start') {
      if (stoppedAt != null) pauses.push({ from: stoppedAt, to: ms });
      stoppedAt = null;
    } else if (String(e.eventType).startsWith('stop')) {
      stoppedAt ??= ms;
    }
  }
  return pauses;
}

function pausedBefore(pauses: Pause[], start: number, now: number): number {
  return pauses.reduce(
    (sum, p) => sum + Math.max(0, Math.min(p.to, now) - Math.max(p.from, start)),
    0,
  );
}

const toMs = (timestamp: unknown) => new Date(timestamp as Date).getTime();
