import { useEffect, useState } from 'react';
import { coachApi } from '../services/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Coach view: request access to athletes and read the summaries of approved athletes.
// Everything here is read-only; coaches cannot change an athlete's data.
export default function CoachDashboard() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [requests, setRequests] = useState([]);
  const [athletes, setAthletes] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () =>
    Promise.all([coachApi.requests(), coachApi.athletes()])
      .then(([reqResult, athleteResult]) => {
        setRequests(reqResult.requests);
        setAthletes(athleteResult.athletes);
        setLoaded(true);
      })
      .catch((err) => setError(err.message));

  useEffect(() => {
    load();
  }, []);

  const handleRequest = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!EMAIL_REGEX.test(email.trim())) {
      setError('Enter a valid athlete email');
      return;
    }

    setBusy(true);
    try {
      const result = await coachApi.requestAccess(email.trim());
      setMessage(result.message);
      setEmail('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (entry) => {
    const text =
      entry.status === 'approved'
        ? `Stop following ${entry.athlete.name}?`
        : 'Cancel this request?';
    if (!window.confirm(text)) return;

    setBusy(true);
    setError('');
    try {
      await coachApi.cancel(entry.id);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const pending = requests.filter((r) => r.status === 'pending');

  return (
    <div className="stack">
      <form className="card" onSubmit={handleRequest}>
        <h2>Request athlete access</h2>
        <p className="muted">Enter an athlete's email. They must approve before you can see their data.</p>
        {message && <p className="success" role="status">{message}</p>}
        {error && <p className="error" role="alert">{error}</p>}
        <label>
          Athlete email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button type="submit" disabled={busy}>{busy ? 'Sending...' : 'Send request'}</button>
      </form>

      {pending.length > 0 && (
        <section className="card">
          <h2>Waiting for approval</h2>
          <ul className="session-list">
            {pending.map((entry) => (
              <li key={entry.id}>
                <div><strong>{entry.athlete.name}</strong></div>
                <div className="muted">{entry.athlete.email}</div>
                <div className="row-actions">
                  <button type="button" className="secondary" disabled={busy} onClick={() => handleCancel(entry)}>Cancel request</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>Your athletes</h2>
        {loaded && athletes.length === 0 && (
          <p className="muted">No approved athletes yet.</p>
        )}
        <ul className="session-list">
          {athletes.map((a) => {
            const entry = requests.find((r) => r.athlete.email === a.email);
            return (
              <li key={a.id}>
                <div><strong>{a.name}</strong> <span className="muted">· {a.email}</span></div>
                <div className="stat-row">
                  <div className="stat">
                    <span className="stat-value">{a.thisWeek}</span>
                    <span className="muted">Load this week</span>
                  </div>
                  <div className="stat">
                    <span className="stat-value">{a.lastWeek}</span>
                    <span className="muted">Load last week</span>
                  </div>
                  <div className="stat">
                    {a.readiness ? (
                      <>
                        <span className="stat-value">{a.readiness.score}</span>
                        <span className={`badge badge-${a.readiness.level}`}>{a.readiness.level}</span>
                      </>
                    ) : (
                      <span className="muted">No check-in yet</span>
                    )}
                    <span className="muted">Readiness</span>
                  </div>
                </div>
                {a.alerts.map((alert) => (
                  <div key={alert.type} className={`alert alert-${alert.severity}`}>
                    <strong>{alert.severity === 'critical' ? 'Critical' : 'Warning'}</strong>
                    <span>{alert.message}</span>
                  </div>
                ))}
                {entry && (
                  <div className="row-actions">
                    <button type="button" className="secondary" disabled={busy} onClick={() => handleCancel(entry)}>Stop following</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
