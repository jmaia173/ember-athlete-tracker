// Business logic: the read-only summary a coach sees for one approved athlete.
// Callers must have already checked that the coach has an approved grant for this athlete.
// Dates use UTC (the server does not know the athlete's timezone).
const { Op } = require('sequelize');
const { Session, CheckIn } = require('../models');
const { calculateWeeklyLoad, startOfWeek, addDays, toDateString } = require('./weeklyLoad');
const { calculateReadiness, readinessLevel } = require('./readiness');
const { getActiveAlerts } = require('./alertService');

async function getAthleteSummary(athleteId, now = new Date()) {
  const today = toDateString(now, 0);
  const since = new Date(`${addDays(startOfWeek(today), -8)}T00:00:00Z`);

  const sessions = await Session.findAll({
    where: { userId: athleteId, performedAt: { [Op.gte]: since } },
  });
  const { thisWeek, lastWeek } = calculateWeeklyLoad(sessions, { today, tzOffsetMinutes: 0 });

  const latest = await CheckIn.findOne({
    where: { userId: athleteId },
    order: [['date', 'DESC']],
  });
  let readiness = null;
  if (latest) {
    const score = calculateReadiness(latest);
    readiness = { date: latest.date, score, level: readinessLevel(score) };
  }

  const alerts = (await getActiveAlerts(athleteId, now)).map(({ type, severity, message }) => ({
    type,
    severity,
    message,
  }));

  return { thisWeek, lastWeek, readiness, alerts };
}

module.exports = { getAthleteSummary };
