const express = require('express');
const { AccessGrant } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { parseId } = require('../services/parseId');

const router = express.Router();

// Athlete side of coach access. Every query is limited to the logged-in athlete's own grants.
router.use(requireAuth, requireRole('athlete'));

const COACH_ATTRIBUTES = ['id', 'name', 'email'];

function toEntry(grant) {
  return {
    id: grant.id,
    status: grant.status,
    coach: { name: grant.coach.name, email: grant.coach.email },
  };
}

// GET /api/access  (pending requests and approved coaches)
router.get('/', async (req, res) => {
  try {
    const grants = await AccessGrant.findAll({
      where: { athleteId: req.user.id },
      include: [{ association: 'coach', attributes: COACH_ATTRIBUTES }],
      order: [['id', 'ASC']],
    });
    const entries = grants.map(toEntry);
    return res.json({
      pending: entries.filter((e) => e.status === 'pending'),
      approved: entries.filter((e) => e.status === 'approved'),
    });
  } catch (err) {
    console.error('List access error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/access/:id/approve  (only a pending request addressed to this athlete)
router.post('/:id/approve', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: 'Invalid request id' });
  }

  try {
    const grant = await AccessGrant.findOne({
      where: { id, athleteId: req.user.id, status: 'pending' },
    });
    if (!grant) {
      return res.status(404).json({ error: 'Request not found' });
    }
    await grant.update({ status: 'approved' });
    return res.json({ approved: true, id });
  } catch (err) {
    console.error('Approve access error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/access/:id  (deny a pending request or revoke an approved coach)
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: 'Invalid request id' });
  }

  try {
    const grant = await AccessGrant.findOne({ where: { id, athleteId: req.user.id } });
    if (!grant) {
      return res.status(404).json({ error: 'Request not found' });
    }
    await grant.destroy();
    return res.json({ removed: true, id });
  } catch (err) {
    console.error('Remove access error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
