const request = require('supertest');
const { app, resetDb, closeDb, registerUser } = require('./helpers');

const bearer = (token) => ({ Authorization: `Bearer ${token}` });
const valid = { type: 'practice', durationMinutes: 60, effort: 5 };

const createSession = async (token, body = valid) => {
  const res = await request(app).post('/api/sessions').set(bearer(token)).send(body);
  return res.body.session;
};

const weeklyThisWeek = async (token) => {
  const today = new Date().toISOString().slice(0, 10);
  const res = await request(app)
    .get(`/api/load/weekly?today=${today}&tzOffset=0`)
    .set(bearer(token));
  return res.body.thisWeek;
};

beforeAll(resetDb);
afterAll(closeDb);

describe('PUT /api/sessions/:id', () => {
  test('rejects requests without a token', async () => {
    const res = await request(app).put('/api/sessions/1').send(valid);
    expect(res.status).toBe(401);
  });

  test('rejects coaches', async () => {
    const { token } = await registerUser({ role: 'coach' });
    const res = await request(app).put('/api/sessions/1').set(bearer(token)).send(valid);
    expect(res.status).toBe(403);
  });

  test('updates the athlete\'s own session', async () => {
    const { token } = await registerUser();
    const session = await createSession(token);

    const res = await request(app)
      .put(`/api/sessions/${session.id}`)
      .set(bearer(token))
      .send({ type: 'game', durationMinutes: 90, effort: 8 });

    expect(res.status).toBe(200);
    expect(res.body.session).toMatchObject({ id: session.id, type: 'game', durationMinutes: 90, effort: 8 });

    const list = await request(app).get('/api/sessions').set(bearer(token));
    expect(list.body.sessions).toHaveLength(1);
    expect(list.body.sessions[0]).toMatchObject({ type: 'game', durationMinutes: 90, effort: 8 });
  });

  test.each([
    ['bad type', { type: 'nap', durationMinutes: 60, effort: 5 }],
    ['duration 0', { type: 'practice', durationMinutes: 0, effort: 5 }],
    ['duration 601', { type: 'practice', durationMinutes: 601, effort: 5 }],
    ['effort 11', { type: 'practice', durationMinutes: 60, effort: 11 }],
    ['missing effort', { type: 'practice', durationMinutes: 60 }],
  ])('rejects invalid input (%s) and keeps the old values', async (label, body) => {
    const { token } = await registerUser();
    const session = await createSession(token);

    const res = await request(app).put(`/api/sessions/${session.id}`).set(bearer(token)).send(body);
    expect(res.status).toBe(400);

    const list = await request(app).get('/api/sessions').set(bearer(token));
    expect(list.body.sessions[0]).toMatchObject(valid);
  });

  test('rejects a non-numeric id', async () => {
    const { token } = await registerUser();
    const res = await request(app).put('/api/sessions/abc').set(bearer(token)).send(valid);
    expect(res.status).toBe(400);
  });

  test('returns 404 for a session that does not exist', async () => {
    const { token } = await registerUser();
    const res = await request(app).put('/api/sessions/999999').set(bearer(token)).send(valid);
    expect(res.status).toBe(404);
  });

  test('returns 404 for another athlete\'s session and leaves it unchanged', async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const session = await createSession(owner.token);

    const res = await request(app)
      .put(`/api/sessions/${session.id}`)
      .set(bearer(other.token))
      .send({ type: 'game', durationMinutes: 10, effort: 1 });
    expect(res.status).toBe(404);

    const list = await request(app).get('/api/sessions').set(bearer(owner.token));
    expect(list.body.sessions[0]).toMatchObject(valid);
  });
});

describe('DELETE /api/sessions/:id', () => {
  test('rejects requests without a token', async () => {
    const res = await request(app).delete('/api/sessions/1');
    expect(res.status).toBe(401);
  });

  test('rejects coaches', async () => {
    const { token } = await registerUser({ role: 'coach' });
    const res = await request(app).delete('/api/sessions/1').set(bearer(token));
    expect(res.status).toBe(403);
  });

  test('deletes the athlete\'s own session', async () => {
    const { token } = await registerUser();
    const session = await createSession(token);

    const res = await request(app).delete(`/api/sessions/${session.id}`).set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: true, id: session.id });

    const list = await request(app).get('/api/sessions').set(bearer(token));
    expect(list.body.sessions).toEqual([]);
  });

  test('rejects a non-numeric id', async () => {
    const { token } = await registerUser();
    const res = await request(app).delete('/api/sessions/abc').set(bearer(token));
    expect(res.status).toBe(400);
  });

  test('returns 404 when deleting the same session twice', async () => {
    const { token } = await registerUser();
    const session = await createSession(token);
    await request(app).delete(`/api/sessions/${session.id}`).set(bearer(token));

    const res = await request(app).delete(`/api/sessions/${session.id}`).set(bearer(token));
    expect(res.status).toBe(404);
  });

  test('returns 404 for another athlete\'s session and keeps it', async () => {
    const owner = await registerUser();
    const other = await registerUser();
    const session = await createSession(owner.token);

    const res = await request(app).delete(`/api/sessions/${session.id}`).set(bearer(other.token));
    expect(res.status).toBe(404);

    const list = await request(app).get('/api/sessions').set(bearer(owner.token));
    expect(list.body.sessions).toHaveLength(1);
  });
});

describe('edit and delete keep the weekly load correct', () => {
  test('load follows create, edit, and delete', async () => {
    const { token } = await registerUser();
    expect(await weeklyThisWeek(token)).toBe(0);

    const session = await createSession(token); // 60 x 5 = 300
    expect(await weeklyThisWeek(token)).toBe(300);

    await request(app)
      .put(`/api/sessions/${session.id}`)
      .set(bearer(token))
      .send({ type: 'practice', durationMinutes: 60, effort: 6 }); // 60 x 6 = 360
    expect(await weeklyThisWeek(token)).toBe(360);

    await request(app).delete(`/api/sessions/${session.id}`).set(bearer(token));
    expect(await weeklyThisWeek(token)).toBe(0);
  });
});
