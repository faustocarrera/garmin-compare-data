import { readFileSync } from 'node:fs';
import { Encoder, Profile } from '@garmin/fitsdk';
import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { parseFit, readFile } from './activity';

const at = (second: number) => new Date(Date.UTC(2026, 0, 1, 8, 0, second));

function fit(sport: string, records: object[], events: [second: number, type: string][] = []) {
  const encoder = new Encoder();
  const write = (num: number, message: object) => encoder.onMesg(num, message as never);
  write(Profile.MesgNum.FILE_ID, { type: 'activity', timeCreated: at(0) });
  for (const [second, eventType] of events) {
    write(Profile.MesgNum.EVENT, { timestamp: at(second), event: 'timer', eventType });
  }
  for (const record of records) write(Profile.MesgNum.RECORD, record);
  write(Profile.MesgNum.SPORT, { sport });
  return encoder.close();
}

describe('parseFit', () => {
  it('reads the sample ride', () => {
    const ride = parseFit(readFileSync('samples/indoor_bike_fenix8.fit'), 'indoor_bike_fenix8.fit');
    expect(ride.name).toBe('indoor_bike_fenix8');
    expect(ride.sport).toBe('cycling');
    expect(ride.time).toHaveLength(3759);
    expect(ride.totalDistance).toBeCloseTo(19002.95);
    // 47 s of pause: the clock ran for 3802 s
    expect(ride.time.at(-1)).toBe(3755);
    expect(ride.metrics.heartRate[0]).toBe(92);
    expect(ride.metrics.power[0]).toBe(40);
  });

  it('counts both feet in the cadence of a run, but not in a ride', () => {
    const records = [{ timestamp: at(0), cadence: 85 }];
    expect(parseFit(fit('running', records), 'a.fit').metrics.cadence).toEqual([170]);
    expect(parseFit(fit('cycling', records), 'a.fit').metrics.cadence).toEqual([85]);
  });

  it('keeps missing readings apart from real zeros', () => {
    const { metrics } = parseFit(
      fit('cycling', [
        { timestamp: at(0), heartRate: 100, power: 0 },
        { timestamp: at(1), power: 200 },
      ]),
      'a.fit',
    );
    expect(metrics.power).toEqual([0, 200]);
    expect(metrics.heartRate).toEqual([100, null]);
  });

  it('takes pauses out of the time', () => {
    const records = [0, 10, 40, 50].map((s) => ({ timestamp: at(s), heartRate: 100 }));
    const events: [number, string][] = [
      [0, 'start'],
      [10, 'stopAll'],
      [40, 'start'],
      [50, 'stopAll'],
    ];
    const run = parseFit(fit('running', records, events), 'a.fit');
    expect(run.time).toEqual([0, 10, 10, 20]);
    expect(run.clock.map((s) => s - run.clock[0])).toEqual([0, 10, 40, 50]);
  });

  it('refuses other files', () => {
    expect(() => parseFit(new TextEncoder().encode('<xml>not fit</xml>'), 'a.tcx')).toThrow(
      'not a FIT file',
    );
  });
});

describe('readFile', () => {
  it('opens the zip that Garmin Connect exports', async () => {
    const data = fit('running', [{ timestamp: at(0), heartRate: 100 }]);
    const zip = zipSync({ 'export/123_ACTIVITY.fit': data, 'readme.txt': new Uint8Array([1]) });
    const activities = await readFile(new File([zip as BlobPart], '123.zip'));
    expect(activities.map((a) => a.name)).toEqual(['123_ACTIVITY']);
  });

  it('says when a zip has nothing to read', async () => {
    const zip = zipSync({ 'readme.txt': new Uint8Array([1]) });
    await expect(readFile(new File([zip as BlobPart], 'a.zip'))).rejects.toThrow('no FIT file');
  });
});
