const request = require('supertest');
const { app, resetDb, closeDb, registerUser } = require('./helpers');

const bearer = (token) => ({ Authorization: `Bearer ${token}` });

const requestAccess = (coachToken, email) =>
  request(app).post('/api/coach/requests').set(bearer(coachToken)).send({ email });

const listAccess = async (athleteToken) =>
  (await request(app).get('/api/access').set(bearer(athleteToken))).body;

const coachAthletes = async (coachToken) =>
  (await request(app).get('/api/coach/athletes').set(bearer(coachToken))).body.athletes;

const coachRequests = async (coachToken) =>
  (await request(app).get('/api/coach/requests').set(bearer(coachToken))).body.requests;

// Coach asks, athlete approves. Returns the grant id.
async function connect(coach, athlete) {
  await requestAccess(coach.token, athlete.user.email);
  const { pending } = await listAccess(athlete.token);
  const grantId = pending[pending.length - 1].id;
  await request(app).post(`/api/access/${grantId}/approve`).set(bearer(athlete.token));
  return grantId;
}

beforeAll(resetDb);
afterAll(closeDb);

describe('role and token checks', () => {
  test.each([
    ['get', '/api/access'],
    ['post', '/api/access/1/approve'],
    ['delete', '/api/access/1'],
    ['post', '/api/coach/requests'],
    ['get', '/api/coach/requests'],
    ['delete', '/api/coach/requests/1'],
    ['get', '/api/coach/athletes'],
  ])('%s %s rejects requests without a token', async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
  });

  test('coaches cannot use the athlete access routes', async () => {
    const coach = await registerUser({ role: 'coach' });
    const res = await request(app).get('/api/access').set(bearer(coach.token));
    expect(res.status).toBe(403);
  });

  test('athletes cannot use the coach routes', async () => {
    const athlete = await registerUser();
    const list = await request(app).get('/api/coach/athletes').set(bearer(athlete.token));
    const ask = await requestAccess(athlete.token, 'someone@test.com');
    expect(list.status).toBe(403);
    expect(ask.status).toBe(403);
  });
});

describe('coach requests access', () => {
  test.each([[undefined], [''], ['not-an-email'], [123]])('rejects invalid email %p', async (email) => {
    const coach = await registerUser({ role: 'coach' });
    const res = await requestAccess(coach.token, email);
    expect(res.status).toBe(400);
  });

  test('creates a pending request that the athlete can see', async () => {
    const coach = await registerUser({ role: 'coach', name: 'Coach Carter' });
    const athlete = await registerUser();

    const res = await requestAccess(coach.token, athlete.user.email);
    expect(res.status).toBe(200);

    const { pending, approved } = await listAccess(athlete.token);
    expect(approved).toEqual([]);
    expect(pending).toHaveLength(1);
    expect(pending[0].coach).toEqual({ name: 'Coach Carter', email: coach.user.email });
    expect(JSON.stringify(pending)).not.toMatch(/password/i);

    const mine = await coachRequests(coach.token);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ status: 'pending', athlete: { email: athlete.user.email } });
  });

  test('matches the email ignoring case and spaces', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    await requestAccess(coach.token, `  ${athlete.user.email.toUpperCase()}  `);
    expect((await listAccess(athlete.token)).pending).toHaveLength(1);
  });

  test('requesting twice does not create a duplicate', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    await requestAccess(coach.token, athlete.user.email);
    await requestAccess(coach.token, athlete.user.email);
    expect((await listAccess(athlete.token)).pending).toHaveLength(1);
  });

  test('gives the same answer for an unknown email and creates nothing', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    const known = await requestAccess(coach.token, athlete.user.email);
    const unknown = await requestAccess(coach.token, 'nobody-here@test.com');

    expect(unknown.status).toBe(known.status);
    expect(unknown.body).toEqual(known.body);
    expect(await coachRequests(coach.token)).toHaveLength(1);
  });

  test('requesting another coach\'s email creates nothing', async () => {
    const coach = await registerUser({ role: 'coach' });
    const otherCoach = await registerUser({ role: 'coach' });
    const res = await requestAccess(coach.token, otherCoach.user.email);
    expect(res.status).toBe(200);
    expect(await coachRequests(coach.token)).toEqual([]);
  });

  test('coach can cancel their own pending request', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    await requestAccess(coach.token, athlete.user.email);
    const [{ id }] = await coachRequests(coach.token);

    const res = await request(app).delete(`/api/coach/requests/${id}`).set(bearer(coach.token));
    expect(res.status).toBe(200);
    expect(await coachRequests(coach.token)).toEqual([]);
    expect((await listAccess(athlete.token)).pending).toEqual([]);
  });

  test('a coach cannot cancel another coach\'s request', async () => {
    const owner = await registerUser({ role: 'coach' });
    const other = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    await requestAccess(owner.token, athlete.user.email);
    const [{ id }] = await coachRequests(owner.token);

    const res = await request(app).delete(`/api/coach/requests/${id}`).set(bearer(other.token));
    expect(res.status).toBe(404);
    expect(await coachRequests(owner.token)).toHaveLength(1);
  });

  test('cancel rejects a non-numeric id', async () => {
    const coach = await registerUser({ role: 'coach' });
    const res = await request(app).delete('/api/coach/requests/abc').set(bearer(coach.token));
    expect(res.status).toBe(400);
  });
});

describe('athlete approves, denies, and revokes', () => {
  test('approving moves the request to approved', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    await connect(coach, athlete);

    const { pending, approved } = await listAccess(athlete.token);
    expect(pending).toEqual([]);
    expect(approved).toHaveLength(1);
    expect(approved[0].coach.email).toBe(coach.user.email);
    expect((await coachRequests(coach.token))[0].status).toBe('approved');
  });

  test('another athlete cannot approve, deny, or see the request', async () => {
    const coach = await registerUser({ role: 'coach' });
    const owner = await registerUser();
    const other = await registerUser();
    await requestAccess(coach.token, owner.user.email);
    const { pending } = await listAccess(owner.token);
    const id = pending[0].id;

    const approve = await request(app).post(`/api/access/${id}/approve`).set(bearer(other.token));
    const remove = await request(app).delete(`/api/access/${id}`).set(bearer(other.token));
    expect(approve.status).toBe(404);
    expect(remove.status).toBe(404);
    expect(await listAccess(other.token)).toEqual({ pending: [], approved: [] });
    expect((await listAccess(owner.token)).pending).toHaveLength(1);
  });

  test('approving an already approved grant returns 404', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    const id = await connect(coach, athlete);
    const res = await request(app).post(`/api/access/${id}/approve`).set(bearer(athlete.token));
    expect(res.status).toBe(404);
  });

  test('approve and remove reject a non-numeric id and a missing id', async () => {
    const athlete = await registerUser();
    const badApprove = await request(app).post('/api/access/abc/approve').set(bearer(athlete.token));
    const badRemove = await request(app).delete('/api/access/abc').set(bearer(athlete.token));
    const missing = await request(app).delete('/api/access/999999').set(bearer(athlete.token));
    expect(badApprove.status).toBe(400);
    expect(badRemove.status).toBe(400);
    expect(missing.status).toBe(404);
  });

  test('denying a pending request removes it and the coach never gets access', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    await requestAccess(coach.token, athlete.user.email);
    const { pending } = await listAccess(athlete.token);

    const res = await request(app).delete(`/api/access/${pending[0].id}`).set(bearer(athlete.token));
    expect(res.status).toBe(200);
    expect(await listAccess(athlete.token)).toEqual({ pending: [], approved: [] });
    expect(await coachAthletes(coach.token)).toEqual([]);
  });

  test('revoking stops the coach\'s access immediately', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    const id = await connect(coach, athlete);
    expect(await coachAthletes(coach.token)).toHaveLength(1);

    const res = await request(app).delete(`/api/access/${id}`).set(bearer(athlete.token));
    expect(res.status).toBe(200);
    expect(await coachAthletes(coach.token)).toEqual([]);
  });
});

describe('coach athletes dashboard (read-only)', () => {
  test('an athlete who has not approved is not visible', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    await requestAccess(coach.token, athlete.user.email);
    expect(await coachAthletes(coach.token)).toEqual([]);
  });

  test('shows an approved athlete with no data yet', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser({ name: 'Alex Athlete' });
    await connect(coach, athlete);

    const athletes = await coachAthletes(coach.token);
    expect(athletes).toHaveLength(1);
    expect(athletes[0]).toMatchObject({
      name: 'Alex Athlete',
      email: athlete.user.email,
      thisWeek: 0,
      lastWeek: 0,
      readiness: null,
      alerts: [],
    });
    expect(JSON.stringify(athletes)).not.toMatch(/password/i);
  });

  test('shows the athlete\'s weekly load, readiness, and alerts', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    await connect(coach, athlete);

    await request(app)
      .post('/api/sessions')
      .set(bearer(athlete.token))
      .send({ type: 'practice', durationMinutes: 60, effort: 5 });
    await request(app)
      .post('/api/checkins')
      .set(bearer(athlete.token))
      .send({ sleepHours: 0, soreness: 10, energy: 1, date: '2026-11-01' });

    const [summary] = await coachAthletes(coach.token);
    expect(summary.thisWeek).toBe(300);
    expect(summary.readiness).toEqual({ date: '2026-11-01', score: 0, level: 'low' });
    expect(summary.alerts.map((a) => a.type)).toEqual(['low_readiness']);
    expect(summary.alerts[0].severity).toBe('critical');
  });

  test('coaches only see their own athletes', async () => {
    const coachA = await registerUser({ role: 'coach' });
    const coachB = await registerUser({ role: 'coach' });
    const athleteA = await registerUser();
    const athleteB = await registerUser();
    await connect(coachA, athleteA);
    await connect(coachB, athleteB);

    const seenByA = await coachAthletes(coachA.token);
    const seenByB = await coachAthletes(coachB.token);
    expect(seenByA.map((a) => a.email)).toEqual([athleteA.user.email]);
    expect(seenByB.map((a) => a.email)).toEqual([athleteB.user.email]);
  });

  test('one athlete can approve several coaches and revoke just one', async () => {
    const coachA = await registerUser({ role: 'coach' });
    const coachB = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    const idA = await connect(coachA, athlete);
    await connect(coachB, athlete);
    expect((await listAccess(athlete.token)).approved).toHaveLength(2);

    await request(app).delete(`/api/access/${idA}`).set(bearer(athlete.token));
    expect(await coachAthletes(coachA.token)).toEqual([]);
    expect(await coachAthletes(coachB.token)).toHaveLength(1);
  });

  test('coaches are blocked from every athlete data route even with approval', async () => {
    const coach = await registerUser({ role: 'coach' });
    const athlete = await registerUser();
    await connect(coach, athlete);

    const paths = ['/api/sessions', '/api/checkins', '/api/readiness', '/api/alerts', '/api/load/weekly'];
    for (const path of paths) {
      const res = await request(app).get(path).set(bearer(coach.token));
      expect(res.status).toBe(403);
    }
  });
});
