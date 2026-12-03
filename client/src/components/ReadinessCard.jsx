import { useEffect, useState } from 'react';
import { readinessApi } from '../services/api';

const LEVEL_LABELS = { high: 'High', moderate: 'Moderate', low: 'Low' };

export default function ReadinessCard({ refreshKey }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  // Re-fetch whenever refreshKey changes (e.g. after a check-in is saved).
  useEffect(() => {
    readinessApi
      .get()
      .then(setData)
      .catch((err) => setError(err.message));
  }, [refreshKey]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <section className="card"><p className="muted">Loading readiness...</p></section>;

  if (!data.latest) {
    return (
      <section className="card">
        <h2>Readiness</h2>
        <p className="muted">Submit a daily check-in to see your readiness score.</p>
      </section>
    );
  }

  const { score, level, date } = data.latest;

  return (
    <section className="card">
      <h2>Readiness</h2>
      <div className="stat-row">
        <div className="stat">
          <span className="stat-value">{score}</span>
          <span className="muted">Score (0-100) for {date}</span>
        </div>
        <div className="stat">
          <span className={`badge badge-${level}`}>{LEVEL_LABELS[level]}</span>
          <span className="muted">Readiness level</span>
        </div>
      </div>
      <p className="muted">Based on sleep (40%), energy (30%), and low soreness (30%).</p>
    </section>
  );
}
