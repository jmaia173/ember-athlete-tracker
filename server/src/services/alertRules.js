// Business logic: pure alert rules. No database or HTTP code, so each rule is easy to test.

const SPIKE_RATIO = 1.5; // this week at least 1.5x last week
const CRITICAL_SPIKE_RATIO = 2; // this week at least 2x last week
const LOW_READINESS_THRESHOLD = 40; // score below this is "low"
const CRITICAL_READINESS_THRESHOLD = 20;
const DROP_POINTS = 20; // latest score this many points below the recent average
const DROP_BASELINE_COUNT = 3; // how many previous check-ins form the average

// Load spike: needs training last week, otherwise there is nothing to compare against.
function evaluateLoadSpike({ thisWeek, lastWeek }) {
  if (!(lastWeek > 0) || thisWeek < lastWeek * SPIKE_RATIO) return null;
  const percent = Math.round((thisWeek / lastWeek - 1) * 100);
  return {
    type: 'load_spike',
    severity: thisWeek >= lastWeek * CRITICAL_SPIKE_RATIO ? 'critical' : 'warning',
    message: `Training load is up ${percent}% on last week (${thisWeek} vs ${lastWeek}). Consider easing off.`,
  };
}

function evaluateLowReadiness(latestScore) {
  if (latestScore === null || latestScore === undefined) return null;
  if (latestScore >= LOW_READINESS_THRESHOLD) return null;
  return {
    type: 'low_readiness',
    severity: latestScore < CRITICAL_READINESS_THRESHOLD ? 'critical' : 'warning',
    message: `Your latest readiness score is ${latestScore}. Prioritise rest and recovery.`,
  };
}

// previousScores: scores of the check-ins before the latest one (newest first).
// Needs a full baseline of check-ins, otherwise one odd day could trigger a false alarm.
function evaluateReadinessDrop(latestScore, previousScores = []) {
  if (latestScore === null || latestScore === undefined) return null;
  const baseline = previousScores.slice(0, DROP_BASELINE_COUNT);
  if (baseline.length < DROP_BASELINE_COUNT) return null;

  const average = baseline.reduce((sum, score) => sum + score, 0) / baseline.length;
  const drop = Math.round(average - latestScore);
  if (drop < DROP_POINTS) return null;

  return {
    type: 'readiness_drop',
    severity: 'warning',
    message: `Readiness fell ${drop} points below your recent average (${Math.round(average)} to ${latestScore}).`,
  };
}

const SEVERITY_ORDER = { critical: 0, warning: 1 };

// Runs every rule and returns the alerts that fired, most severe first.
function evaluateAlerts({ thisWeek = 0, lastWeek = 0, latestScore = null, previousScores = [] } = {}) {
  return [
    evaluateLoadSpike({ thisWeek, lastWeek }),
    evaluateLowReadiness(latestScore),
    evaluateReadinessDrop(latestScore, previousScores),
  ]
    .filter(Boolean)
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
}

module.exports = {
  evaluateLoadSpike,
  evaluateLowReadiness,
  evaluateReadinessDrop,
  evaluateAlerts,
  SPIKE_RATIO,
  LOW_READINESS_THRESHOLD,
  DROP_POINTS,
  DROP_BASELINE_COUNT,
};
