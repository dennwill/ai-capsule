import { useState } from 'react';

const empty = {
  project_name: '',
  prompt_title: '',
  prompt_version: '',
  prompt_text: '',
  response_summary: '',
  category: '',
  usefulness: '',
  reviewed: false,
  improved: false,
  screenshot_url: '',
  notes: '',
};

function fromCapsule(capsule) {
  if (!capsule) return empty;
  return Object.fromEntries(
    Object.keys(empty).map((key) => {
      if (key === 'reviewed' || key === 'improved') return [key, Boolean(capsule[key])];
      return [key, capsule[key] ?? ''];
    })
  );
}

export default function CapsuleForm({ initial, onSave, onCancel }) {
  const [values, setValues] = useState(() => fromCapsule(initial));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    const { name, type, checked, value } = e.target;
    setValues((v) => ({ ...v, [name]: type === 'checkbox' ? checked : value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSave(values);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h2>{initial ? 'Edit capsule' : 'New capsule'}</h2>

      <div className="form-grid">
        <label>
          Project name *
          <input name="project_name" value={values.project_name} onChange={handleChange} required />
        </label>
        <label>
          Prompt title *
          <input name="prompt_title" value={values.prompt_title} onChange={handleChange} required />
        </label>
        <label>
          Version
          <input
            name="prompt_version"
            value={values.prompt_version}
            onChange={handleChange}
            placeholder="v1"
          />
        </label>
        <label>
          Category
          <input
            name="category"
            value={values.category}
            onChange={handleChange}
            placeholder="coding, writing, research..."
          />
        </label>
      </div>

      <label>
        Prompt text *
        <textarea
          name="prompt_text"
          rows="6"
          value={values.prompt_text}
          onChange={handleChange}
          required
        />
      </label>

      <label>
        Response summary
        <textarea
          name="response_summary"
          rows="3"
          value={values.response_summary}
          onChange={handleChange}
        />
      </label>

      <div className="form-grid">
        <label>
          Usefulness
          <select name="usefulness" value={values.usefulness} onChange={handleChange}>
            <option value="">Not rated</option>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
          </select>
        </label>
        <label>
          Screenshot URL
          <input
            type="url"
            name="screenshot_url"
            value={values.screenshot_url}
            onChange={handleChange}
            placeholder="https://..."
          />
        </label>
      </div>

      <div className="checks">
        <label className="check">
          <input type="checkbox" name="reviewed" checked={values.reviewed} onChange={handleChange} />
          Reviewed
        </label>
        <label className="check">
          <input type="checkbox" name="improved" checked={values.improved} onChange={handleChange} />
          Improved
        </label>
      </div>

      <label>
        Notes
        <textarea name="notes" rows="3" value={values.notes} onChange={handleChange} />
      </label>

      {error && <p className="alert">{error}</p>}

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : initial ? 'Save changes' : 'Create capsule'}
        </button>
      </div>
    </form>
  );
}
