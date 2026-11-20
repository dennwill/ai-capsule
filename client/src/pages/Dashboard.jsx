import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import CapsuleCard from '../components/CapsuleCard.jsx';
import CapsuleForm from '../components/CapsuleForm.jsx';

export default function Dashboard() {
  const { user, clearUser } = useAuth();
  const [capsules, setCapsules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  function handleError(err) {
    if (err.status === 401) return clearUser();
    setError(err.message);
  }

  useEffect(() => {
    api('/api/capsules')
      .then(setCapsules)
      .catch(handleError)
      .finally(() => setLoading(false));
  }, []);

  function openForm(capsule = null) {
    setEditing(capsule);
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeForm() {
    setEditing(null);
    setFormOpen(false);
  }

  async function save(values) {
    try {
      if (editing) {
        const updated = await api(`/api/capsules/${editing.id}`, { method: 'PUT', body: values });
        setCapsules((list) => list.map((c) => (c.id === updated.id ? updated : c)));
      } else {
        const created = await api('/api/capsules', { method: 'POST', body: values });
        setCapsules((list) => [created, ...list]);
      }
      setError('');
      closeForm();
    } catch (err) {
      if (err.status === 401) clearUser();
      throw err;
    }
  }

  async function remove(capsule) {
    if (!window.confirm(`Delete "${capsule.prompt_title}"? This can't be undone.`)) return;
    try {
      await api(`/api/capsules/${capsule.id}`, { method: 'DELETE' });
      setCapsules((list) => list.filter((c) => c.id !== capsule.id));
      if (editing?.id === capsule.id) closeForm();
      setError('');
    } catch (err) {
      handleError(err);
    }
  }

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>Your capsules</h1>
          <p className="muted">Signed in as {user.login}</p>
        </div>
        {!formOpen && (
          <button className="btn btn-primary" onClick={() => openForm()}>
            New capsule
          </button>
        )}
      </div>

      {error && <p className="alert">{error}</p>}

      {formOpen && (
        <CapsuleForm
          key={editing?.id ?? 'new'}
          initial={editing}
          onSave={save}
          onCancel={closeForm}
        />
      )}

      {loading && <p className="status">Loading capsules...</p>}

      {!loading && capsules.length === 0 && (
        <div className="empty">
          <p>No capsules yet. Save your first prompt to get started.</p>
        </div>
      )}

      <div className="capsule-list">
        {capsules.map((capsule) => (
          <CapsuleCard
            key={capsule.id}
            capsule={capsule}
            onEdit={() => openForm(capsule)}
            onDelete={() => remove(capsule)}
          />
        ))}
      </div>
    </section>
  );
}
