// sqlite stores utc with no zone marker, add Z so the browser converts to local time
function formatDate(value) {
  return new Date(value.replace(' ', 'T') + 'Z').toLocaleString();
}

export default function CapsuleCard({ capsule, onEdit, onDelete }) {
  const safeScreenshot = capsule.screenshot_url && /^https?:\/\//i.test(capsule.screenshot_url);

  return (
    <article className="card capsule">
      <header className="capsule-head">
        <div>
          <p className="project">{capsule.project_name}</p>
          <h3>
            {capsule.prompt_title}
            {capsule.prompt_version && <span className="version">{capsule.prompt_version}</span>}
          </h3>
        </div>
        <div className="capsule-actions">
          <button className="btn btn-ghost" onClick={onEdit}>
            Edit
          </button>
          <button className="btn btn-danger" onClick={onDelete}>
            Delete
          </button>
        </div>
      </header>

      <div className="badges">
        {capsule.category && <span className="badge">{capsule.category}</span>}
        {capsule.usefulness && (
          <span className={`badge badge-${capsule.usefulness.toLowerCase()}`}>
            {capsule.usefulness} usefulness
          </span>
        )}
        {capsule.reviewed === 1 && <span className="badge badge-yes">Reviewed</span>}
        {capsule.improved === 1 && <span className="badge badge-yes">Improved</span>}
      </div>

      <pre className="prompt">{capsule.prompt_text}</pre>

      {capsule.response_summary && (
        <p>
          <strong>Response:</strong> {capsule.response_summary}
        </p>
      )}
      {capsule.notes && (
        <p>
          <strong>Notes:</strong> {capsule.notes}
        </p>
      )}
      {safeScreenshot && (
        <p>
          <a href={capsule.screenshot_url} target="_blank" rel="noopener noreferrer">
            View screenshot
          </a>
        </p>
      )}

      <footer className="muted small">Saved {formatDate(capsule.created_at)}</footer>
    </article>
  );
}
