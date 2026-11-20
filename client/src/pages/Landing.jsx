import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Landing() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();

  return (
    <section className="hero">
      <div className="hero-text">
        {params.get('error') && (
          <p className="alert">Sign in failed. Please try again.</p>
        )}
        <h1>Keep the AI prompts worth keeping.</h1>
        <p className="lead">
          AI Capsule is a personal library for the prompts you actually use. Save the prompt, a
          summary of the response, how useful it was, and whether you reviewed or improved it, all
          grouped by project.
        </p>
        <ul className="feature-list">
          <li>Store prompts with their version, category, and notes</li>
          <li>Mark each one as reviewed or improved as you iterate</li>
          <li>Your capsules are private to your GitHub account</li>
        </ul>
        {!loading && (
          <Link to={user ? '/dashboard' : '/login'} className="btn btn-primary btn-large">
            {!user && (
              <svg
                className="btn-icon"
                viewBox="0 0 16 16"
                width="18"
                height="18"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.5 7.5 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
              </svg>
            )}
            {user ? 'Open your dashboard' : 'Sign in with GitHub'}
          </Link>
        )}
      </div>

      <article className="card capsule hero-preview" aria-label="Example capsule">
        <p className="preview-tag">Example capsule</p>
        <div>
          <p className="project">CSE3CWA Assignment</p>
          <h3>
            Explain JWT cookies to a beginner<span className="version">v2</span>
          </h3>
        </div>
        <div className="badges">
          <span className="badge">Debugging</span>
          <span className="badge badge-high">High usefulness</span>
          <span className="badge badge-yes">Reviewed</span>
          <span className="badge badge-yes">Improved</span>
        </div>
        <pre className="prompt">
          {'Explain how an HttpOnly cookie differs from localStorage for storing a JWT. Use a short example and mention XSS.'}
        </pre>
        <p>
          <strong>Response:</strong> Clear comparison. Missed the SameSite part, so v2 asks for it.
        </p>
        <p>
          <strong>Notes:</strong> Reused this for the README section.
        </p>
      </article>
    </section>
  );
}
