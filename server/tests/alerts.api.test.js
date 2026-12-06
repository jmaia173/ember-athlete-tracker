const request = require('supertest');
const { app, resetDb, closeDb, registerUser } = require('./helpers');
const { Session, Alert } = require('../src/models');

const bearer = (token) => ({ Authorization: `Bearer ${token}` });
const DAY_MS = 24 * 60 * 60 * 1000;

const getAlerts = async (token) => {
  const res = await request(app).get('/api/alerts').set(bearer(token));
  return res.body.alerts;
};

const postCheckIn = (token, body) =>
  request(app).post('/api/checkins').set(bearer(token)).send(body);

const postSession = (token, body) =>
  request(app).post('/api/sessions').set(bearer(token)).send(body);

const types = (alerts) => alerts.map((a) => a.type).sort();

const GOOD = { sleepHours: 8, soreness: 1, energy: 10 }; // readiness 100

beforeAll(resetDb);
afterAll(closeDb);

describe('GET /api/alerts access', () => {
  test('rejects requests without a token', async () => {
    const res = await request(app).get('/api/alerts');
    expect(res.status).toBe(401);
  });

  test('rejects coaches', async () => {
    const { token } = await registerUser({ role: 'coach' });
    const res = await request(app).get('/api/alerts').set(bearer(token));
    expect(res.status).toBe(403);
  });

  test('a new athlete has no alerts', async () => {
    const { token } = await registerUser();
    expect(await getAlerts(token)).toEqual([]);
  });
});

describe('load spike alerts', () => {
  test('raised by a big session and cleared when it is deleted', async () => {
    const { token, user } = await registerUser();
    // Last week: 20 min x effort 5 = 100 (created directly, so no event fires).
    await Session.create({
      userId: user.id,
      type: 'practice',
      durationMinutes: 20,
      effort: 5,
      performedAt: new Date(Date.now() - 7 * DAY_MS),
    });

    // This week: 60 x 5 = 300, which is 3x last week.
    const created = await postSession(token, { type: 'practice', durationMinutes: 60, effort: 5 });
    let alerts = await getAlerts(token);
    expect(types(alerts)).toEqual(['load_spike']);
    expect(alerts[0].severity).toBe('critical');

    await request(app).delete(`/api/sessions/${created.body.session.id}`).set(bearer(token));
    expect(await getAlerts(token)).toEqual([]);
  });

  test('no alert when the increase is under 50%', async () => {
    const { token, user } = await registerUser();
    await Session.create({
      userId: user.id,
      type: 'practice',
      durationMinutes: 20,
      effort: 5,
      performedAt: new Date(Date.now() - 7 * DAY_MS),
    });

    await postSession(token, { type: 'practice', durationMinutes: 20, effort: 6 }); // 120 vs 100
    expect(await getAlerts(token)).toEqual([]);
  });

  test('editing a session re-evaluates the alert', async () => {
    const { token, user } = await registerUser();
    await Session.create({
      userId: user.id,
      type: 'practice',
      durationMinutes: 20,
      effort: 5,
      performedAt: new Date(Date.now() - 7 * DAY_MS),
    });

    const created = await postSession(token, { type: 'practice', durationMinutes: 60, effort: 5 });
    expect(types(await getAlerts(token))).toEqual(['load_spike']);

    await request(app)
      .put(`/api/sessions/${created.body.session.id}`)
      .set(bearer(token))
      .send({ type: 'practice', durationMinutes: 10, effort: 5 }); // 50 vs 100
    expect(await getAlerts(token)).toEqual([]);
  });

  test('a load alert from an earlier week is not shown', async () => {
    const { token, user } = await registerUser();
    await Alert.create({
      userId: user.id,
      type: 'load_spike',
      severity: 'warning',
      message: 'old alert',
      weekStart: '2000-01-03',
    });
    expect(await getAlerts(token)).toEqual([]);
  });
});

describe('readiness alerts', () => {
  test('a very low score raises a critical low_readiness alert, cleared when updated', async () => {
    const { token } = await registerUser();
    await postCheckIn(token, { sleepHours: 0, soreness: 10, energy: 1, date: '2026-11-01' });

    const alerts = await getAlerts(token);
    expect(types(alerts)).toEqual(['low_readiness']);
    expect(alerts[0].severity).toBe('critical');

    await postCheckIn(token, { ...GOOD, date: '2026-11-01' });
    expect(await getAlerts(token)).toEqual([]);
  });

  test('a sharp drop below the recent average raises readiness_drop only', async () => {
    const { token } = await registerUser();
    await postCheckIn(token, { ...GOOD, date: '2026-11-01' });
    await postCheckIn(token, { ...GOOD, date: '2026-11-02' });
    await postCheckIn(token, { ...GOOD, date: '2026-11-03' });
    expect(await getAlerts(token)).toEqual([]);

    // Score 50: not "low", but 50 points under the 100 average.
    await postCheckIn(token, { sleepHours: 4, soreness: 5, energy: 5, date: '2026-11-04' });
    expect(types(await getAlerts(token))).toEqual(['readiness_drop']);
  });

  test('a very low score after good days raises both readiness alerts, critical first', async () => {
    const { token } = await registerUser();
    await postCheckIn(token, { ...GOOD, date: '2026-11-01' });
    await postCheckIn(token, { ...GOOD, date: '2026-11-02' });
    await postCheckIn(token, { ...GOOD, date: '2026-11-03' });
    await postCheckIn(token, { sleepHours: 0, soreness: 10, energy: 1, date: '2026-11-04' });

    const alerts = await getAlerts(token);
    expect(types(alerts)).toEqual(['low_readiness', 'readiness_drop']);
    expect(alerts[0].severity).toBe('critical');
  });

  test('deleting the bad check-in clears the alerts', async () => {
    const { token } = await registerUser();
    const bad = await postCheckIn(token, { sleepHours: 0, soreness: 10, energy: 1, date: '2026-11-01' });
    expect(types(await getAlerts(token))).toEqual(['low_readiness']);

    await request(app).delete(`/api/checkins/${bad.body.checkIn.id}`).set(bearer(token));
    expect(await getAlerts(token)).toEqual([]);
  });
});

describe('alert isolation', () => {
  test("an athlete never sees another athlete's alerts", async () => {
    const a = await registerUser();
    const b = await registerUser();
    await postCheckIn(a.token, { sleepHours: 0, soreness: 10, energy: 1, date: '2026-11-01' });

    expect(types(await getAlerts(a.token))).toEqual(['low_readiness']);
    expect(await getAlerts(b.token)).toEqual([]);
  });
});
