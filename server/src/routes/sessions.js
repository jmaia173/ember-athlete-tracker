const express = require('express');
const { Session } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validateSession } = require('../services/sessionValidation');
const { parseId } = require('../services/parseId');
const { bus, EVENTS } = require('../events/eventBus');

const router = express.Router();

// Every route requires a logged-in athlete and only touches that athlete's data.
router.use(requireAuth, requireRole('athlete'));

// POST /api/sessions
router.post('/', async (req, res) => {
  const error = validateSession(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const session = await Session.create({
      userId: req.user.id,
      type: req.body.type,
      durationMinutes: Number(req.body.durationMinutes),
      effort: Number(req.body.effort),
    });
    await bus.publish(EVENTS.SESSION_SAVED, { userId: req.user.id });
    return res.status(201).json({ session });
  } catch (err) {
    console.error('Create session error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/sessions
router.get('/', async (req, res) => {
  try {
    const sessions = await Session.findAll({
      where: { userId: req.user.id },
      order: [['performedAt', 'DESC'], ['id', 'DESC']],
    });
    return res.json({ sessions });
  } catch (err) {
    console.error('List sessions error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/sessions/:id  (edit type, duration, and effort of one of the athlete's own sessions)
router.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: 'Invalid session id' });
  }

  const error = validateSession(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    // Filtering by userId means another athlete's session looks the same as a missing one (404).
    const session = await Session.findOne({ where: { id, userId: req.user.id } });
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    await session.update({
      type: req.body.type,
      durationMinutes: Number(req.body.durationMinutes),
      effort: Number(req.body.effort),
    });
    await bus.publish(EVENTS.SESSION_SAVED, { userId: req.user.id });
    return res.json({ session });
  } catch (err) {
    console.error('Update session error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/sessions/:id
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: 'Invalid session id' });
  }

  try {
    const session = await Session.findOne({ where: { id, userId: req.user.id } });
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }

    await session.destroy();
    await bus.publish(EVENTS.SESSION_DELETED, { userId: req.user.id });
    return res.json({ deleted: true, id });
  } catch (err) {
    console.error('Delete session error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
