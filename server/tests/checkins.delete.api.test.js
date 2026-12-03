const request = require('supertest');
const { app, resetDb, closeDb, registerUser } = require('./helpers');

const bearer = (token) => ({ Authorization: `Bearer ${token}` });
const good = { sleepHours: 8, soreness: 1, energy: 10 };

const createCheckIn = async (token, date) => {
  const res = await request(app).post('/api/checkins').set(bearer(token)).send({ ...good, date });
  return res.body.checkIn;
};

beforeAll(resetDb);
afterAll(closeDb);

describe('DELETE /api/checkins/:id', () => {
  test('rejects requests without a token', async () => {
    const res = await request(app).delete('/api/checkins/1');
    expect(res.status).toBe(401);
  });

  test('rejects coaches', async () => {
    const { token } = await registerUser({ role: 'coach' });
    const res = await request(app).delete('/api/checkins/1').set(bearer(token));
    expect(res.status).toBe(403);
  });

  test('deletes the athlete\'s own check-in and it disappears from readiness', async () => {
    const { token } = await registerUser();
    const checkIn = await createCheckIn(token, '2026-11-10');

    const res = await request(app).delete(`/api/checkins/${checkIn.id}`).set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: true, id: checkIn.id });

    const list = await request(app).get('/api/checkins').set(bearer(token));
    expect(list.body.checkIns).toEqual([]);

    const readiness = await request(app).get('/api/readiness').set(bearer(token));
    expect(readiness.body.latest).toBeNull();
  });

  test('rejects a non-numeric id', async () => {
    const { token } = await registerUser();
    const res = await request(app).delete('/api/checkins/abc').set(bearer(token));
    expect(res.status).toBe(400);
  });

  test('returns 404 when deleting the same check-in twice', async () => {
    const { token } = await registerUser();
    const checkIn = await createCheckIn(token, '2026-11-11');
    await request(app).delete(`/api/checkins/${checkIn.id}`).set(bearer(token));

    const res = await request(app).delete(`/api/checkins/${checkIn.id}`).set(bearer(token));
    expect(res.status).toBe(404);
  });

  test('returns 404 for another athlete\'s check-in and keeps it', async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const checkIn = await createCheckIn(owner.token, '2026-11-12');

    const res = await request(app).delete(`/api/checkins/${checkIn.id}`).set(bearer(other.token));
    expect(res.status).toBe(404);

    const list = await request(app).get('/api/checkins').set(bearer(owner.token));
    expect(list.body.checkIns).toHaveLength(1);
  });
});

describe('editing a past check-in', () => {
  test('posting again with a past date updates it instead of adding a duplicate', async () => {
    const { token } = await registerUser();
    await createCheckIn(token, '2026-11-13');

    const res = await request(app)
      .post('/api/checkins')
      .set(bearer(token))
      .send({ sleepHours: 5, soreness: 6, energy: 4, date: '2026-11-13' });
    expect(res.status).toBe(200);
    expect(res.body.updated).toBe(true);

    const list = await request(app).get('/api/checkins').set(bearer(token));
    expect(list.body.checkIns).toHaveLength(1);
    expect(list.body.checkIns[0]).toMatchObject({ date: '2026-11-13', sleepHours: 5, soreness: 6, energy: 4 });
  });
});
