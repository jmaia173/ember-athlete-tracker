const {
  evaluateLoadSpike,
  evaluateLowReadiness,
  evaluateReadinessDrop,
  evaluateAlerts,
} = require('../src/services/alertRules');

describe('evaluateLoadSpike', () => {
  test('no alert when last week had no training', () => {
    expect(evaluateLoadSpike({ thisWeek: 500, lastWeek: 0 })).toBeNull();
  });

  test('no alert just below the 1.5x threshold', () => {
    expect(evaluateLoadSpike({ thisWeek: 149, lastWeek: 100 })).toBeNull();
  });

  test('warning at exactly 1.5x', () => {
    const alert = evaluateLoadSpike({ thisWeek: 150, lastWeek: 100 });
    expect(alert).toMatchObject({ type: 'load_spike', severity: 'warning' });
    expect(alert.message).toContain('50%');
  });

  test('critical at 2x or more', () => {
    expect(evaluateLoadSpike({ thisWeek: 200, lastWeek: 100 }).severity).toBe('critical');
  });

  test('no alert when load went down', () => {
    expect(evaluateLoadSpike({ thisWeek: 50, lastWeek: 100 })).toBeNull();
  });
});

describe('evaluateLowReadiness', () => {
  test.each([[null], [undefined], [40], [70], [100]])('no alert for %p', (score) => {
    expect(evaluateLowReadiness(score)).toBeNull();
  });

  test('warning below 40', () => {
    expect(evaluateLowReadiness(39)).toMatchObject({ type: 'low_readiness', severity: 'warning' });
  });

  test('critical below 20', () => {
    expect(evaluateLowReadiness(19).severity).toBe('critical');
    expect(evaluateLowReadiness(0).severity).toBe('critical');
  });
});

describe('evaluateReadinessDrop', () => {
  test('no alert without a latest score', () => {
    expect(evaluateReadinessDrop(null, [80, 80, 80])).toBeNull();
  });

  test('no alert with fewer than 3 previous check-ins', () => {
    expect(evaluateReadinessDrop(10, [90, 90])).toBeNull();
  });

  test('no alert when the drop is under 20 points', () => {
    expect(evaluateReadinessDrop(61, [80, 80, 80])).toBeNull();
  });

  test('alert at exactly 20 points below the average', () => {
    const alert = evaluateReadinessDrop(60, [80, 80, 80]);
    expect(alert).toMatchObject({ type: 'readiness_drop', severity: 'warning' });
    expect(alert.message).toContain('20 points');
  });

  test('only the 3 most recent previous scores form the baseline', () => {
    // Baseline is 80, 80, 80. The old 0 is ignored, so the average is not dragged down.
    expect(evaluateReadinessDrop(60, [80, 80, 80, 0])).not.toBeNull();
  });

  test('no alert when readiness improved', () => {
    expect(evaluateReadinessDrop(95, [50, 50, 50])).toBeNull();
  });
});

describe('evaluateAlerts', () => {
  test('returns an empty list when nothing fires', () => {
    expect(evaluateAlerts({ thisWeek: 100, lastWeek: 100, latestScore: 80, previousScores: [80, 80, 80] })).toEqual([]);
  });

  test('works with no arguments', () => {
    expect(evaluateAlerts()).toEqual([]);
  });

  test('returns all alerts that fire, most severe first', () => {
    const alerts = evaluateAlerts({
      thisWeek: 150,
      lastWeek: 100,
      latestScore: 10,
      previousScores: [90, 90, 90],
    });
    expect(alerts.map((a) => a.type).sort()).toEqual(['load_spike', 'low_readiness', 'readiness_drop']);
    expect(alerts[0].severity).toBe('critical');
    expect(alerts[alerts.length - 1].severity).toBe('warning');
  });
});
