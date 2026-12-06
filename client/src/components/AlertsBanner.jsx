import { useEffect, useState } from 'react';
import { alertsApi } from '../services/api';

// Shows the athlete's active overload and recovery alerts (most severe first).
// Re-fetches whenever refreshKey changes. Renders nothing when there are no alerts.
export default function AlertsBanner({ refreshKey }) {
  const [alerts, setAlerts] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    alertsApi
      .list()
      .then(({ alerts: list }) => {
        setAlerts(list);
        setError('');
      })
      .catch((err) => setError(err.message));
  }, [refreshKey]);

  if (error) return <p className="error">{error}</p>;
  if (alerts.length === 0) return null;

  return (
    <section className="card alerts" role="status" aria-label="Training alerts">
      <h2>Alerts</h2>
      {alerts.map((a) => (
        <div key={a.id} className={`alert alert-${a.severity}`}>
          <strong>{a.severity === 'critical' ? 'Critical' : 'Warning'}</strong>
          <span>{a.message}</span>
        </div>
      ))}
    </section>
  );
}
