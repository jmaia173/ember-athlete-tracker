// Business logic: daily readiness score (0-100) from a check-in.
// Pure functions with no database or HTTP code, so they are easy to unit test.

// How much each factor contributes. The weights must add up to 1.
const WEIGHTS = { sleep: 0.4, energy: 0.3, soreness: 0.3 };

// Sleep beyond this many hours gives no extra credit.
const SLEEP_TARGET_HOURS = 8;

// Level cut-offs (inclusive lower bounds).
const HIGH_THRESHOLD = 70;
const MODERATE_THRESHOLD = 40;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Converts a value from [min, max] to a 0..1 fraction.
function toFraction(value, min, max) {
  return (clamp(value, min, max) - min) / (max - min);
}

// sleepHours: 0-24, soreness: 1-10 (10 = very sore), energy: 1-10 (10 = very energetic).
// Soreness is inverted because high soreness means LOWER readiness.
function calculateReadiness(checkIn) {
  const sleepHours = Number(checkIn && checkIn.sleepHours);
  const soreness = Number(checkIn && checkIn.soreness);
  const energy = Number(checkIn && checkIn.energy);

  const valid = [sleepHours, soreness, energy].every(Number.isFinite);
  if (!checkIn || !valid || checkIn.sleepHours == null || checkIn.soreness == null || checkIn.energy == null) {
    throw new TypeError('Invalid check-in: sleepHours, soreness, and energy must be numbers');
  }

  const sleepScore = toFraction(sleepHours, 0, SLEEP_TARGET_HOURS);
  const energyScore = toFraction(energy, 1, 10);
  const sorenessScore = 1 - toFraction(soreness, 1, 10);

  const total =
    sleepScore * WEIGHTS.sleep + energyScore * WEIGHTS.energy + sorenessScore * WEIGHTS.soreness;

  return Math.round(total * 100);
}

function readinessLevel(score) {
  if (score >= HIGH_THRESHOLD) return 'high';
  if (score >= MODERATE_THRESHOLD) return 'moderate';
  return 'low';
}

module.exports = { calculateReadiness, readinessLevel, WEIGHTS };
