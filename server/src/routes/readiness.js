const express = require('express');
const { CheckIn } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const { calculateReadiness, readinessLevel } = require('../services/readiness');

const router = express.Router();

router.use(requireAuth, requireRole('athlete'));

// How many days of history to return (also feeds the charts later).
const HISTORY_DAYS = 14;

function toEntry(checkIn) {
  const score = calculateReadiness(checkIn);
  return {
    date: checkIn.date,
    score,
    level: readinessLevel(score),
    sleepHours: checkIn.sleepHours,
    soreness: checkIn.soreness,
    energy: checkIn.energy,
  };
}

// GET /api/readiness
// Returns { latest, history }: history is oldest -> newest, latest is the newest entry (or null).
router.get('/', async (req, res) => {
  try {
    const rows = await CheckIn.findAll({
      where: { userId: req.user.id },
      order: [['date', 'DESC']],
      limit: HISTORY_DAYS,
    });

    const history = rows.map(toEntry).reverse();
    const latest = history.length > 0 ? history[history.length - 1] : null;
    return res.json({ latest, history });
  } catch (err) {
    console.error('Readiness error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
