const express = require('express');
const { Op } = require('sequelize');
const { Session } = require('../models');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  calculateWeeklyLoad,
  calculateLoadHistory,
  startOfWeek,
  addDays,
  toDateString,
} = require('../services/weeklyLoad');

const router = express.Router();
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_WEEKS = 4;
const MAX_WEEKS = 12;

router.use(requireAuth, requireRole('athlete'));

// Validates the shared today/tzOffset query parameters.
// Returns { error } or { today, tzOffsetMinutes }.
function parseTimeParams(query) {
  const { today, tzOffset } = query;

  if (today !== undefined && !DATE_REGEX.test(today)) {
    return { error: 'today must be in YYYY-MM-DD format' };
  }

  let tzOffsetMinutes = 0;
  if (tzOffset !== undefined) {
    tzOffsetMinutes = Number(tzOffset);
    if (!Number.isInteger(tzOffsetMinutes) || Math.abs(tzOffsetMinutes) > 840) {
      return { error: 'tzOffset must be a valid number of minutes' };
    }
  }

  return { today, tzOffsetMinutes };
}

// GET /api/load/weekly?today=YYYY-MM-DD&tzOffset=480
// The client sends its local date and timezone offset so weeks match the athlete's calendar.
router.get('/weekly', async (req, res) => {
  const parsed = parseTimeParams(req.query);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }
  const { tzOffsetMinutes } = parsed;

  try {
    const base = parsed.today || toDateString(new Date(), tzOffsetMinutes);
    // Only load the two weeks we need (plus a one-day buffer for timezone shifts).
    const since = new Date(`${addDays(startOfWeek(base), -8)}T00:00:00Z`);

    const sessions = await Session.findAll({
      where: { userId: req.user.id, performedAt: { [Op.gte]: since } },
    });

    return res.json(calculateWeeklyLoad(sessions, { today: base, tzOffsetMinutes }));
  } catch (err) {
    console.error('Weekly load error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/load/history?weeks=4&today=YYYY-MM-DD&tzOffset=480
// Weekly totals for the last N weeks (oldest first), used by the load chart.
router.get('/history', async (req, res) => {
  const parsed = parseTimeParams(req.query);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }
  const { tzOffsetMinutes } = parsed;

  let weeks = DEFAULT_WEEKS;
  if (req.query.weeks !== undefined) {
    weeks = Number(req.query.weeks);
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > MAX_WEEKS) {
      return res.status(400).json({ error: `weeks must be a whole number between 1 and ${MAX_WEEKS}` });
    }
  }

  try {
    const base = parsed.today || toDateString(new Date(), tzOffsetMinutes);
    // Oldest week to include, plus a one-day buffer for timezone shifts.
    const since = new Date(`${addDays(startOfWeek(base), -7 * (weeks - 1) - 1)}T00:00:00Z`);

    const sessions = await Session.findAll({
      where: { userId: req.user.id, performedAt: { [Op.gte]: since } },
    });

    const history = calculateLoadHistory(sessions, { today: base, tzOffsetMinutes, weeks });
    return res.json({ weeks: history });
  } catch (err) {
    console.error('Load history error:', err);
    return res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
