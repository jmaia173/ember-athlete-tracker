const { calculateLoadHistory } = require('../src/services/weeklyLoad');

// 2026-11-18 is a Wednesday, so the current week starts on Monday 2026-11-16.
const TODAY = '2026-11-18';

const session = (isoDate, durationMinutes, effort) => ({
  performedAt: new Date(isoDate),
  durationMinutes,
  effort,
});

describe('calculateLoadHistory', () => {
  test('returns the requested number of weeks, oldest first, ending with this week', () => {
    const history = calculateLoadHistory([], { today: TODAY, weeks: 4 });
    expect(history.map((w) => w.weekStart)).toEqual([
      '2026-10-26',
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
    ]);
  });

  test('weeks without sessions have a load of 0', () => {
    const history = calculateLoadHistory([], { today: TODAY, weeks: 3 });
    expect(history.map((w) => w.load)).toEqual([0, 0, 0]);
  });

  test('puts each session in the right week and sums within a week', () => {
    const sessions = [
      session('2026-11-17T12:00:00Z', 60, 5), // this week: 300
      session('2026-11-16T08:00:00Z', 10, 10), // this week (Monday): 100
      session('2026-11-10T12:00:00Z', 30, 4), // last week: 120
      session('2026-10-27T12:00:00Z', 20, 5), // three weeks back: 100
    ];
    const history = calculateLoadHistory(sessions, { today: TODAY, weeks: 4 });
    expect(history.map((w) => w.load)).toEqual([100, 0, 120, 400]);
  });

  test('week boundaries: Sunday belongs to the old week, Monday to the new one', () => {
    const sessions = [
      session('2026-11-15T23:00:00Z', 10, 1), // Sunday, last week: 10
      session('2026-11-16T01:00:00Z', 10, 2), // Monday, this week: 20
    ];
    const history = calculateLoadHistory(sessions, { today: TODAY, weeks: 2 });
    expect(history.map((w) => w.load)).toEqual([10, 20]);
  });

  test('ignores sessions older than the range and sessions in future weeks', () => {
    const sessions = [
      session('2026-10-19T12:00:00Z', 60, 5), // before the 4-week range
      session('2026-11-24T12:00:00Z', 60, 5), // next week
    ];
    const history = calculateLoadHistory(sessions, { today: TODAY, weeks: 4 });
    expect(history.map((w) => w.load)).toEqual([0, 0, 0, 0]);
  });

  test('uses the timezone offset to decide the athlete\'s local day', () => {
    // 2026-11-16T03:00Z is still Sunday 2026-11-15 in UTC-8 (offset 480), so last week.
    const sessions = [session('2026-11-16T03:00:00Z', 10, 1)];
    const utc = calculateLoadHistory(sessions, { today: TODAY, weeks: 2, tzOffsetMinutes: 0 });
    const local = calculateLoadHistory(sessions, { today: TODAY, weeks: 2, tzOffsetMinutes: 480 });
    expect(utc.map((w) => w.load)).toEqual([0, 10]);
    expect(local.map((w) => w.load)).toEqual([10, 0]);
  });

  test('accepts a custom load strategy', () => {
    const strategy = { calculate: () => 1 };
    const sessions = [session('2026-11-17T12:00:00Z', 60, 5), session('2026-11-17T13:00:00Z', 60, 5)];
    const history = calculateLoadHistory(sessions, { today: TODAY, weeks: 1, strategy });
    expect(history).toEqual([{ weekStart: '2026-11-16', load: 2 }]);
  });
});
