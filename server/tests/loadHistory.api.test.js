const request = require('supertest');
const { app, resetDb, closeDb, registerUser } = require('./helpers');
const { Session } = require('../src/models');

const bearer = (token) => ({ Authorization: `Bearer ${token}` });
const TODAY = '2026-11-18';

const getHistory = (token, query = '') =>
  request(app).get(`/api/load/history?today=${TODAY}&tzOffset=0${query}`).set(bearer(token));

const addSession = (userId, isoDate, durationMinutes, effort) =>
  Session.create({
    userId,
    type: 'practice',
    durationMinutes,
    effort,
    performedAt: new Date(isoDate),
  });

beforeAll(resetDb);
afterAll(closeDb);

describe('GET /api/load/history', () => {
  test('rejects requests without a token', async () => {
    const res = await request(app).get('/api/load/history');
    expect(res.status).toBe(401);
  });

  test('rejects coaches', async () => {
    const { token } = await registerUser({ role: 'coach' });
    const res = await getHistory(token);
    expect(res.status).toBe(403);
  });

  test('returns 4 empty weeks for a new athlete', async () => {
    const { token } = await registerUser();
    const res = await getHistory(token);
    expect(res.status).toBe(200);
    expect(res.body.weeks).toEqual([
      { weekStart: '2026-10-26', load: 0 },
      { weekStart: '2026-11-02', load: 0 },
      { weekStart: '2026-11-09', load: 0 },
      { weekStart: '2026-11-16', load: 0 },
    ]);
  });

  test('buckets the athlete\'s sessions into weeks and ignores older ones', async () => {
    const { token, user } = await registerUser();
    await addSession(user.id, '2026-11-17T12:00:00Z', 60, 5); // this week: 300
    await addSession(user.id, '2026-11-10T12:00:00Z', 30, 4); // last week: 120
    await addSession(user.id, '2026-10-27T12:00:00Z', 10, 10); // three weeks back: 100
    await addSession(user.id, '2026-10-19T12:00:00Z', 60, 5); // outside the 4-week range

    const res = await getHistory(token);
    expect(res.body.weeks.map((w) => w.load)).toEqual([100, 0, 120, 300]);
  });

  test('the weeks parameter changes how far back it goes', async () => {
    const { token, user } = await registerUser();
    await addSession(user.id, '2026-10-19T12:00:00Z', 60, 5); // 300, 4 weeks back

    const two = await getHistory(token, '&weeks=2');
    const five = await getHistory(token, '&weeks=5');
    expect(two.body.weeks).toHaveLength(2);
    expect(five.body.weeks).toHaveLength(5);
    expect(five.body.weeks[0]).toEqual({ weekStart: '2026-10-19', load: 300 });
  });

  test.each([['0'], ['13'], ['abc'], ['1.5'], ['-2']])('rejects weeks=%s', async (value) => {
    const { token } = await registerUser();
    const res = await getHistory(token, `&weeks=${value}`);
    expect(res.status).toBe(400);
  });

  test('rejects a badly formatted date', async () => {
    const { token } = await registerUser();
    const res = await request(app).get('/api/load/history?today=nope').set(bearer(token));
    expect(res.status).toBe(400);
  });

  test('rejects an invalid timezone offset', async () => {
    const { token } = await registerUser();
    const res = await request(app).get('/api/load/history?tzOffset=99999').set(bearer(token));
    expect(res.status).toBe(400);
  });

  test("an athlete never sees another athlete's load history", async () => {
    const a = await registerUser();
    const b = await registerUser();
    await addSession(a.user.id, '2026-11-17T12:00:00Z', 60, 5);

    const res = await getHistory(b.token);
    expect(res.body.weeks.map((w) => w.load)).toEqual([0, 0, 0, 0]);
  });
});
