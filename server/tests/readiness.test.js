const { calculateReadiness, readinessLevel, WEIGHTS } = require('../src/services/readiness');

describe('readiness weights', () => {
  test('weights add up to 1', () => {
    const sum = WEIGHTS.sleep + WEIGHTS.energy + WEIGHTS.soreness;
    expect(sum).toBeCloseTo(1);
  });
});

describe('calculateReadiness', () => {
  test('best possible check-in scores 100', () => {
    expect(calculateReadiness({ sleepHours: 8, soreness: 1, energy: 10 })).toBe(100);
  });

  test('worst possible check-in scores 0', () => {
    expect(calculateReadiness({ sleepHours: 0, soreness: 10, energy: 1 })).toBe(0);
  });

  test('a middle check-in scores 50', () => {
    expect(calculateReadiness({ sleepHours: 4, soreness: 5, energy: 5 })).toBe(50);
  });

  test('a good check-in scores 70', () => {
    expect(calculateReadiness({ sleepHours: 6, soreness: 4, energy: 7 })).toBe(70);
  });

  test('sleep above 8 hours gives no extra credit', () => {
    const eight = calculateReadiness({ sleepHours: 8, soreness: 5, energy: 5 });
    const twelve = calculateReadiness({ sleepHours: 12, soreness: 5, energy: 5 });
    expect(twelve).toBe(eight);
  });

  test('more soreness lowers the score', () => {
    const fresh = calculateReadiness({ sleepHours: 8, soreness: 2, energy: 7 });
    const sore = calculateReadiness({ sleepHours: 8, soreness: 9, energy: 7 });
    expect(sore).toBeLessThan(fresh);
  });

  test('more energy raises the score', () => {
    const tired = calculateReadiness({ sleepHours: 8, soreness: 5, energy: 2 });
    const energetic = calculateReadiness({ sleepHours: 8, soreness: 5, energy: 9 });
    expect(energetic).toBeGreaterThan(tired);
  });

  test('accepts numeric strings (values may arrive from the database as text)', () => {
    expect(calculateReadiness({ sleepHours: '8', soreness: '1', energy: '10' })).toBe(100);
  });

  test('throws a clear error when a field is missing', () => {
    expect(() => calculateReadiness({ sleepHours: 8, soreness: 3 })).toThrow('Invalid check-in');
  });

  test('throws a clear error for non-numeric values', () => {
    expect(() => calculateReadiness({ sleepHours: 'abc', soreness: 3, energy: 5 })).toThrow(TypeError);
  });

  test('throws a clear error when no check-in is given', () => {
    expect(() => calculateReadiness(undefined)).toThrow('Invalid check-in');
  });
});

describe('readinessLevel', () => {
  test.each([
    [100, 'high'],
    [70, 'high'],
    [69, 'moderate'],
    [40, 'moderate'],
    [39, 'low'],
    [0, 'low'],
  ])('score %i is %s', (score, level) => {
    expect(readinessLevel(score)).toBe(level);
  });
});
