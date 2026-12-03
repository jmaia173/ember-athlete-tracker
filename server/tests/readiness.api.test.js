const request = require('supertest');
const { app, resetDb, closeDb, registerUser } = require('./helpers');

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

const postCheckIn = (token, body) =>
  request(app).post('/api/checkins').set(bearer(token)).send(body);

beforeAll(resetDb);
afterAll(closeDb);

describe('GET /api/readiness', () => {
  test('rejects requests without a token', async () => {
    const res = await request(app).get('/api/readiness');
    expect(res.status).toBe(401);
  });

  test('rejects coaches', async () => {
    const { token } = await registerUser({ role: 'coach' });
    const res = await request(app).get('/api/readiness').set(bearer(token));
    expect(res.status).toBe(403);
  });

  test('returns an empty result when the athlete has no check-ins', async () => {
    const { token } = await registerUser();
    const res = await request(app).get('/api/readiness').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.latest).toBeNull();
    expect(res.body.history).toEqual([]);
  });

  test('returns the score and level for a check-in', async () => {
    const { token } = await registerUser();
    await postCheckIn(token, { sleepHours: 4, soreness: 5, energy: 5, date: '2026-11-01' });

    const res = await request(app).get('/api/readiness').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.latest).toMatchObject({ date: '2026-11-01', score: 50, level: 'moderate' });
  });

  test('history is ordered oldest to newest and latest is the newest date', async () => {
    const { token } = await registerUser();
    const good = { sleepHours: 8, soreness: 1, energy: 10 };
    await postCheckIn(token, { ...good, date: '2026-11-03' });
    await postCheckIn(token, { ...good, date: '2026-11-01' });
    await postCheckIn(token, { ...good, date: '2026-11-02' });

    const res = await request(app).get('/api/readiness').set(bearer(token));
    expect(res.body.history.map((h) => h.date)).toEqual(['2026-11-01', '2026-11-02', '2026-11-03']);
    expect(res.body.latest.date).toBe('2026-11-03');
    expect(res.body.latest.score).toBe(100);
  });

  test('updating a check-in recalculates the score without adding an entry', async () => {
    const { token } = await registerUser();
    await postCheckIn(token, { sleepHours: 8, soreness: 1, energy: 10, date: '2026-11-05' });
    await postCheckIn(token, { sleepHours: 0, soreness: 10, energy: 1, date: '2026-11-05' });

    const res = await request(app).get('/api/readiness').set(bearer(token));
    expect(res.body.history).toHaveLength(1);
    expect(res.body.latest.score).toBe(0);
    expect(res.body.latest.level).toBe('low');
  });

  test("an athlete never sees another athlete's readiness data", async () => {
    const a = await registerUser();
    const b = await registerUser();
    await postCheckIn(a.token, { sleepHours: 8, soreness: 1, energy: 10, date: '2026-11-06' });

    const res = await request(app).get('/api/readiness').set(bearer(b.token));
    expect(res.body.latest).toBeNull();
    expect(res.body.history).toEqual([]);
  });
});
