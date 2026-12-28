import { describe, expect, it } from 'vitest';
import { dayNumber, isTimeZone, localDate, nextDay, nextTier, startOfDay, streaks, tierFor } from '../src';

const INDIA = 'Asia/Kolkata';
describe('a player’s day', () => {
  it('begins at midnight where they are', () => {
    // 20:00 UTC on the 1st is half past one in the morning of the 2nd in India.
    const at = new Date('2027-01-01T20:00:00Z');
    expect([localDate(at), localDate(at, INDIA), localDate(at, 'America/New_York')]).toEqual(['2027-01-01', '2027-01-02', '2027-01-01']);
    expect(nextDay(at, INDIA).toISOString()).toBe('2027-01-02T18:30:00.000Z');
    expect(nextDay(at).toISOString()).toBe('2027-01-02T00:00:00.000Z');
  });
  it('starts right on the days when the clocks change, and everywhere else', () => {
    expect(startOfDay('2027-03-14', 'America/New_York').toISOString()).toBe('2027-03-14T05:00:00.000Z');
    expect(startOfDay('2027-03-15', 'America/New_York').toISOString()).toBe('2027-03-15T04:00:00.000Z');
    // The last four change their clocks at midnight, so one of their days begins at one o'clock.
    for (const zone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kathmandu', 'Europe/Berlin', 'Australia/Lord_Howe', 'America/Havana', 'America/Santiago', 'America/Asuncion', 'Atlantic/Azores']) {
      for (let day = dayNumber('2026-01-01'); day < dayNumber('2028-01-01'); day++) {
        const date = new Date(day * 86_400_000).toISOString().slice(0, 10);
        const start = startOfDay(date, zone);
        expect([localDate(start, zone), localDate(new Date(start.getTime() - 1), zone) < date], `${zone} ${date}`).toEqual([date, true]);
      }
    }
  });
  it('knows a zone from nonsense, under the old names browsers still use too', () => {
    expect([INDIA, 'Asia/Calcutta', 'UTC', 'Mars/Olympus', '', "'; DROP TABLE"].map(isTimeZone)).toEqual([true, true, true, false, false, false]);
  });
});

describe('streaks', () => {
  const day = (d: number) => dayNumber('2026-03-01') + d - 1;
  const today = day(10);
  it('without forgiveness counts days in a row, once each, and is still open the day after', () => {
    expect(streaks([day(10), day(9), day(9), day(7)], today, 0)).toEqual({ current: 2, best: 2 });
    expect(streaks([day(9), day(8)], today, 0).current).toBe(2);
    expect(streaks([day(8), day(7), day(6)], today, 0)).toEqual({ current: 0, best: 3 });
  });
  it('forgives one missed day at a time, without counting it', () => {
    expect(streaks([day(10), day(8), day(6), day(5)], today)).toEqual({ current: 4, best: 4 });
    expect(streaks([day(8), day(7)], today)).toEqual({ current: 2, best: 2 }); // yesterday was the missed one, today can save it
    expect(streaks([day(7), day(6)], today)).toEqual({ current: 0, best: 2 });
    expect(streaks([day(10), day(7), day(6)], today)).toEqual({ current: 1, best: 2 });
  });
  it('handles no activity', () => expect(streaks([], today)).toEqual({ current: 0, best: 0 }));
});

it('says how far the next rank is, in the numbers on screen', () => {
  expect(nextTier(1200)).toEqual({ name: 'Épée', points: 100 });
  expect([tierFor(1299.4).name, nextTier(1299.4)]).toEqual(['Foil', { name: 'Épée', points: 1 }]);
  // Shown as 1300, so it is an Épée.
  expect([tierFor(1299.6).name, nextTier(1299.6)]).toEqual(['Épée', { name: 'Sabre', points: 200 }]);
  expect(nextTier(2100)).toBeNull();
});
