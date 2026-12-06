import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { sessionsApi } from '../services/api';
import AccessPanel from '../components/AccessPanel';
import AlertsBanner from '../components/AlertsBanner';
import CheckInForm from '../components/CheckInForm';
import CheckInHistory from '../components/CheckInHistory';
import CoachDashboard from '../components/CoachDashboard';
import ReadinessCard from '../components/ReadinessCard';
import SessionForm from '../components/SessionForm';
import SessionList from '../components/SessionList';
import TrainingCharts from '../components/TrainingCharts';
import WeeklyLoad from '../components/WeeklyLoad';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [sessions, setSessions] = useState([]);
  const [loadError, setLoadError] = useState('');
  // Bumped after each session create/edit/delete so the weekly load card re-fetches.
  const [sessionVersion, setSessionVersion] = useState(0);
  // Bumped after each check-in save/edit/delete so readiness and history re-fetch.
  const [checkInVersion, setCheckInVersion] = useState(0);
  // Bumped only when history changes an entry, to remount the form so it prefills correctly.
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (user.role !== 'athlete') return;
    sessionsApi
      .list()
      .then(({ sessions: list }) => setSessions(list))
      .catch((err) => setLoadError(err.message));
  }, [user.role]);

  // New session appears in the list immediately after saving.
  const handleCreate = async (payload) => {
    const { session } = await sessionsApi.create(payload);
    setSessions((prev) => [session, ...prev]);
    setSessionVersion((v) => v + 1);
  };

  const handleUpdate = async (id, payload) => {
    const { session } = await sessionsApi.update(id, payload);
    setSessions((prev) => prev.map((s) => (s.id === id ? session : s)));
    setSessionVersion((v) => v + 1);
  };

  const handleDelete = async (id) => {
    await sessionsApi.remove(id);
    setSessions((prev) => prev.filter((s) => s.id !== id));
    setSessionVersion((v) => v + 1);
  };

  const handleCheckInSaved = () => setCheckInVersion((v) => v + 1);

  const handleHistoryChanged = () => {
    setCheckInVersion((v) => v + 1);
    setFormKey((k) => k + 1);
  };

  return (
    <main className="page">
      <header className="topbar">
        <h1 className="brand">Ember</h1>
        <button className="secondary" onClick={logout}>Log out</button>
      </header>

      <section className="card">
        <h2>Welcome, {user.name}</h2>
        {user.role === 'coach' && (
          <p className="muted">Coach view: read-only access to athletes who approve you.</p>
        )}
      </section>

      {user.role === 'coach' && <CoachDashboard />}

      {user.role === 'athlete' && (
        <div className="stack">
          <AlertsBanner refreshKey={sessionVersion + checkInVersion} />
          <ReadinessCard refreshKey={checkInVersion} />
          <WeeklyLoad refreshKey={sessionVersion} />
          <TrainingCharts refreshKey={sessionVersion + checkInVersion} />
          <CheckInForm key={formKey} onSaved={handleCheckInSaved} />
          <CheckInHistory refreshKey={checkInVersion} onChanged={handleHistoryChanged} />
          <SessionForm onCreate={handleCreate} />
          {loadError && <p className="error">{loadError}</p>}
          <SessionList sessions={sessions} onUpdate={handleUpdate} onDelete={handleDelete} />
          <AccessPanel />
        </div>
      )}
    </main>
  );
}
