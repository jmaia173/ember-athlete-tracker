const express = require('express');
const { CheckIn } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { validateCheckIn } = require('../services/checkinValidation');
const { parseId } = require('../services/parseId');
const { bus, EVENTS } = require('../events/eventBus');

const router = express.Router();

router.use(requireAuth, requireRole('athlete'));

// POST /api/checkins  (creates the check-in for a date, or updates it if one exists)
// This upsert is also how a past check-in is edited: post again with that date.
router.post('/', async (req, res) => {
  const error = validateCheckIn(req.body);
  if (error) {
    return res.status(400).json({ error });
  }

  try {
    const date = req.body.date || new Date().toISOString().slice(0, 10);
    const values = {
      sleepHours: Number(req.body.sleepHours),
      soreness: Number(req.body.soreness),
      energy: Number(req.body.energy),
    };

    const existing = await CheckIn.findOne({ where: { userId: req.user.id, date } });
    if (existing) {
      await existing.update(values);
      await bus.publish(EVENTS.CHECKIN_SAVED, { userId: req.user.id });
      return res.json({ checkIn: existing, updated: true });
    }

    const checkIn = await CheckIn.create({ userId: req.user.id, date, ...values });
    await bus.publish(EVENTS.CHECKIN_SAVED, { userId: req.user.id });
    return res.status(201).json({ checkIn, updated: false });
  } catch (err) {
    console.error('Check-in error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/checkins  (this athlete's recent check-ins, newest first)
router.get('/', async (req, res) => {
  try {
    const checkIns = await CheckIn.findAll({
      where: { userId: req.user.id },
      order: [['date', 'DESC']],
      limit: 30,
    });
    return res.json({ checkIns });
  } catch (err) {
    console.error('List check-ins error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// DELETE /api/checkins/:id
router.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: 'Invalid check-in id' });
  }

  try {
    // Filtering by userId means another athlete's check-in looks the same as a missing one (404).
    const checkIn = await CheckIn.findOne({ where: { id, userId: req.user.id } });
    if (!checkIn) {
      return res.status(404).json({ error: 'Check-in not found' });
    }

    await checkIn.destroy();
    await bus.publish(EVENTS.CHECKIN_DELETED, { userId: req.user.id });
    return res.json({ deleted: true, id });
  } catch (err) {
    console.error('Delete check-in error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
