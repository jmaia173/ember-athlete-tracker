const express = require('express');
const { User, AccessGrant } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { parseId } = require('../services/parseId');
const { getAthleteSummary } = require('../services/coachService');

const router = express.Router();

// Coach side. Coaches only ever read data through these routes, and only for athletes
// whose grant is approved, so they never touch the athlete routes.
router.use(requireAuth, requireRole('coach'));

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ATHLETE_ATTRIBUTES = ['id', 'name', 'email'];

// POST /api/coach/requests  { email }
// The answer is the same whether or not the athlete exists, so coaches cannot
// use this route to find out which emails are registered.
router.post('/requests', async (req, res) => {
  const { email } = req.body;
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    return res.status(400).json({ error: 'A valid athlete email is required' });
  }

  try {
    const athlete = await User.findOne({
      where: { email: email.trim().toLowerCase(), role: 'athlete' },
    });
    if (athlete) {
      await AccessGrant.findOrCreate({
        where: { coachId: req.user.id, athleteId: athlete.id },
        defaults: { status: 'pending' },
      });
    }
    return res.json({ message: 'If an athlete with that email exists, your request has been sent.' });
  } catch (err) {
    console.error('Request access error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/coach/requests  (this coach's pending and approved requests)
router.get('/requests', async (req, res) => {
  try {
    const grants = await AccessGrant.findAll({
      where: { coachId: req.user.id },
      include: [{ association: 'athlete', attributes: ATHLETE_ATTRIBUTES }],
      order: [['id', 'ASC']],
    });
    return res.json({
      requests: grants.map((g) => ({
        id: g.id,
        status: g.status,
        athlete: { name: g.athlete.name, email: g.athlete.email },
      })),
    });
  } catch (err) {
    console.error('List requests error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/coach/requests/:id  (cancel a request, or stop following an approved athlete)
router.delete('/requests/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: 'Invalid request id' });
  }

  try {
    const grant = await AccessGrant.findOne({ where: { id, coachId: req.user.id } });
    if (!grant) {
      return res.status(404).json({ error: 'Request not found' });
    }
    await grant.destroy();
    return res.json({ removed: true, id });
  } catch (err) {
    console.error('Cancel request error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/coach/athletes  (read-only summary of every athlete who approved this coach)
router.get('/athletes', async (req, res) => {
  try {
    const grants = await AccessGrant.findAll({
      where: { coachId: req.user.id, status: 'approved' },
      include: [{ association: 'athlete', attributes: ATHLETE_ATTRIBUTES }],
    });

    const athletes = await Promise.all(
      grants.map(async (grant) => ({
        id: grant.athlete.id,
        name: grant.athlete.name,
        email: grant.athlete.email,
        ...(await getAthleteSummary(grant.athlete.id)),
      }))
    );
    athletes.sort((a, b) => a.name.localeCompare(b.name));

    return res.json({ athletes });
  } catch (err) {
    console.error('List coach athletes error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
