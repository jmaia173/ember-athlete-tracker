import { useState } from 'react';

const TYPES = ['practice', 'game', 'lifting', 'conditioning', 'other'];
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// onUpdate(id, payload) and onDelete(id) are async functions provided by the Dashboard.
export default function SessionList({ sessions, onUpdate, onDelete }) {
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const startEdit = (s) => {
    setEditingId(s.id);
    setForm({ type: s.type, durationMinutes: s.durationMinutes, effort: s.effort });
    setError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(null);
    setError('');
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSave = async (id) => {
    const duration = Number(form.durationMinutes);
    const effort = Number(form.effort);
    if (!Number.isInteger(duration) || duration < 1 || duration > 600) {
      setError('Duration must be between 1 and 600 minutes');
      return;
    }
    if (!Number.isInteger(effort) || effort < 1 || effort > 10) {
      setError('Effort must be a whole number between 1 and 10');
      return;
    }

    setBusy(true);
    setError('');
    try {
      await onUpdate(id, form);
      cancelEdit();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this session? This cannot be undone.')) return;
    setBusy(true);
    setError('');
    try {
      await onDelete(id);
      if (editingId === id) cancelEdit();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (sessions.length === 0) {
    return (
      <section className="card">
        <h2>Your sessions</h2>
        <p className="muted">No sessions yet. Log your first one above.</p>
      </section>
    );
  }

  return (
    <section className="card">
      <h2>Your sessions</h2>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="session-list">
        {sessions.map((s) => (
          <li key={s.id}>
            {editingId === s.id ? (
              <div className="inline-form">
                <label>
                  Type
                  <select name="type" value={form.type} onChange={handleChange}>
                    {TYPES.map((t) => (
                      <option key={t} value={t}>{capitalize(t)}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Duration (minutes)
                  <input type="number" name="durationMinutes" min="1" max="600" value={form.durationMinutes} onChange={handleChange} />
                </label>
                <label>
                  Effort (1-10)
                  <input type="number" name="effort" min="1" max="10" value={form.effort} onChange={handleChange} />
                </label>
                <div className="row-actions">
                  <button type="button" disabled={busy} onClick={() => handleSave(s.id)}>Save</button>
                  <button type="button" className="secondary" disabled={busy} onClick={cancelEdit}>Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <strong>{capitalize(s.type)}</strong>
                  <span className="muted"> · {new Date(s.performedAt).toLocaleDateString()}</span>
                </div>
                <div className="muted">{s.durationMinutes} min · effort {s.effort}/10</div>
                <div className="row-actions">
                  <button type="button" className="secondary" disabled={busy} onClick={() => startEdit(s)}>Edit</button>
                  <button type="button" className="danger" disabled={busy} onClick={() => handleDelete(s.id)}>Delete</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
