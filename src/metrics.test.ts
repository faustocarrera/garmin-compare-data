import { describe, expect, it } from 'vitest';
import { formatStart } from './metrics';

describe('formatStart', () => {
  const morning = new Date(2026, 4, 3, 7, 5, 9);
  const evening = new Date(2026, 4, 3, 18, 30, 0);
  const nextDay = new Date(2026, 4, 4, 7, 5, 9);

  it('is the date alone when no other workout shares it', () => {
    expect(formatStart(morning, [morning, nextDay])).toBe(morning.toLocaleDateString());
  });

  it('adds the time of day to tell apart workouts of the same date', () => {
    const all = [morning, evening, nextDay];
    expect(formatStart(morning, all)).toBe(`${morning.toLocaleDateString()} 07:05:09`);
    expect(formatStart(evening, all)).toBe(`${evening.toLocaleDateString()} 18:30:00`);
    expect(formatStart(nextDay, all)).toBe(nextDay.toLocaleDateString());
  });
});
