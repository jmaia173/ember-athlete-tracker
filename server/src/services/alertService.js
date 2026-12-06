// Business logic: gathers an athlete's data, runs the alert rules, and stores the result.
// Dates use UTC (the server does not know the athlete's timezone when an event fires).
const { Op } = require('sequelize');
const { Session, CheckIn, Alert } = require('../models');
const { calculateWeeklyLoad, startOfWeek, addDays, toDateString } = require('./weeklyLoad');
const { calculateReadiness } = require('./readiness');
const { evaluateAlerts } = require('./alertRules');

const SEVERITY_ORDER = { critical: 0, warning: 1 };

// Re-evaluates one athlete's alerts and replaces their stored alerts with the result.
async function refreshAlertsForUser(userId, now = new Date()) {
  const today = toDateString(now, 0);
  const weekStart = startOfWeek(today);
  const since = new Date(`${addDays(weekStart, -8)}T00:00:00Z`);

  const sessions = await Session.findAll({
    where: { userId, performedAt: { [Op.gte]: since } },
  });
  const { thisWeek, lastWeek } = calculateWeeklyLoad(sessions, { today, tzOffsetMinutes: 0 });

  // Latest check-in plus the three before it, newest first.
  const checkIns = await CheckIn.findAll({
    where: { userId },
    order: [['date', 'DESC']],
    limit: 4,
  });
  const scores = checkIns.map((checkIn) => calculateReadiness(checkIn));
  const latestScore = scores.length > 0 ? scores[0] : null;

  const alerts = evaluateAlerts({
    thisWeek,
    lastWeek,
    latestScore,
    previousScores: scores.slice(1),
  });

  await Alert.destroy({ where: { userId } });
  if (alerts.length > 0) {
    await Alert.bulkCreate(
      alerts.map((alert) => ({
        ...alert,
        userId,
        weekStart: alert.type === 'load_spike' ? weekStart : null,
      }))
    );
  }
  return alerts;
}

// Returns the athlete's active alerts, most severe first.
// A load-spike alert only counts during the week it was raised, so it cannot go stale.
async function getActiveAlerts(userId, now = new Date()) {
  const currentWeekStart = startOfWeek(toDateString(now, 0));
  const rows = await Alert.findAll({ where: { userId }, order: [['id', 'ASC']] });

  return rows
    .filter((row) => row.type !== 'load_spike' || row.weekStart === currentWeekStart)
    .map((row) => ({ id: row.id, type: row.type, severity: row.severity, message: row.message }))
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}

module.exports = { refreshAlertsForUser, getActiveAlerts };
