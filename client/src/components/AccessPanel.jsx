import { useEffect, useState } from 'react';
import { accessApi } from '../services/api';

// Athlete panel: approve or deny coach requests, and revoke approved coaches.
export default function AccessPanel() {
  const [data, setData] = useState({ pending: [], approved: [] });
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () =>
    accessApi
      .list()
      .then((result) => {
        setData(result);
        setLoaded(true);
      })
      .catch((err) => setError(err.message));

  useEffect(() => {
    load();
  }, []);

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = (id) => run(() => accessApi.approve(id));
  const handleDeny = (id) => run(() => accessApi.remove(id));
  const handleRevoke = (entry) => {
    if (!window.confirm(`Remove ${entry.coach.name}'s access to your data?`)) return;
    run(() => accessApi.remove(entry.id));
  };

  return (
    <section className="card">
      <h2>Coach access</h2>
      <p className="muted">Coaches only see your data after you approve them. They can never edit it.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {loaded && data.pending.length === 0 && data.approved.length === 0 && (
        <p className="muted">No coach requests yet. A coach can request access using your email.</p>
      )}

      {data.pending.length > 0 && (
        <>
          <h3>Pending requests</h3>
          <ul className="session-list">
            {data.pending.map((entry) => (
              <li key={entry.id}>
                <div><strong>{entry.coach.name}</strong></div>
                <div className="muted">{entry.coach.email}</div>
                <div className="row-actions">
                  <button type="button" disabled={busy} onClick={() => handleApprove(entry.id)}>Approve</button>
                  <button type="button" className="secondary" disabled={busy} onClick={() => handleDeny(entry.id)}>Deny</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {data.approved.length > 0 && (
        <>
          <h3>Approved coaches</h3>
          <ul className="session-list">
            {data.approved.map((entry) => (
              <li key={entry.id}>
                <div><strong>{entry.coach.name}</strong></div>
                <div className="muted">{entry.coach.email}</div>
                <div className="row-actions">
                  <button type="button" className="danger" disabled={busy} onClick={() => handleRevoke(entry)}>Revoke access</button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
