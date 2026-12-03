import { useEffect, useState } from 'react';
import { checkInsApi } from '../services/api';

// Lists past check-ins (last 30) with inline edit and delete.
// refreshKey: re-fetch when it changes. onChanged: called after an edit or delete.
export default function CheckInHistory({ refreshKey, onChanged }) {
  const [checkIns, setCheckIns] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    checkInsApi
      .list()
      .then(({ checkIns: list }) => {
        setCheckIns(list);
        setLoaded(true);
      })
      .catch((err) => setError(err.message));
  }, [refreshKey]);

  const startEdit = (c) => {
    setEditingId(c.id);
    setForm({ sleepHours: c.sleepHours, soreness: c.soreness, energy: c.energy });
    setError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(null);
    setError('');
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSave = async (checkIn) => {
    const sleep = Number(form.sleepHours);
    if (form.sleepHours === '' || Number.isNaN(sleep) || sleep < 0 || sleep > 24) {
      setError('Sleep must be between 0 and 24 hours');
      return;
    }
    for (const field of ['soreness', 'energy']) {
      const n = Number(form[field]);
      if (form[field] === '' || !Number.isInteger(n) || n < 1 || n > 10) {
        setError(`${field.charAt(0).toUpperCase() + field.slice(1)} must be a whole number between 1 and 10`);
        return;
      }
    }

    setBusy(true);
    setError('');
    try {
      // Posting with an existing date updates that day's check-in.
      const { checkIn: saved } = await checkInsApi.save({ ...form, date: checkIn.date });
      setCheckIns((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
      cancelEdit();
      if (onChanged) onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this check-in? This cannot be undone.')) return;
    setBusy(true);
    setError('');
    try {
      await checkInsApi.remove(id);
      setCheckIns((prev) => prev.filter((c) => c.id !== id));
      if (editingId === id) cancelEdit();
      if (onChanged) onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h2>Past check-ins</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {loaded && checkIns.length === 0 && <p className="muted">No check-ins yet.</p>}
      <ul className="session-list">
        {checkIns.map((c) => (
          <li key={c.id}>
            {editingId === c.id ? (
              <div className="inline-form">
                <strong>{c.date}</strong>
                <label>
                  Sleep (hours)
                  <input type="number" name="sleepHours" min="0" max="24" step="0.5" value={form.sleepHours} onChange={handleChange} />
                </label>
                <label>
                  Soreness (1-10)
                  <input type="number" name="soreness" min="1" max="10" value={form.soreness} onChange={handleChange} />
                </label>
                <label>
                  Energy (1-10)
                  <input type="number" name="energy" min="1" max="10" value={form.energy} onChange={handleChange} />
                </label>
                <div className="row-actions">
                  <button type="button" disabled={busy} onClick={() => handleSave(c)}>Save</button>
                  <button type="button" className="secondary" disabled={busy} onClick={cancelEdit}>Cancel</button>
                </div>
              </div>
            ) : (
              <>
                <div><strong>{c.date}</strong></div>
                <div className="muted">
                  Sleep {c.sleepHours} h · soreness {c.soreness}/10 · energy {c.energy}/10
                </div>
                <div className="row-actions">
                  <button type="button" className="secondary" disabled={busy} onClick={() => startEdit(c)}>Edit</button>
                  <button type="button" className="danger" disabled={busy} onClick={() => handleDelete(c.id)}>Delete</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
