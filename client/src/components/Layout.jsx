import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Layout() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  return (
    <div className="page">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand">
            <span className="logo" aria-hidden="true" />
            AI Capsule
          </Link>
          <nav className="header-nav">
            {!loading && user && (
              <>
                <Link to="/dashboard">Dashboard</Link>
                <span className="user-chip">
                  {user.avatar_url && <img src={user.avatar_url} alt="" />}
                  {user.login}
                </span>
                <button className="btn btn-ghost" onClick={handleLogout}>
                  Log out
                </button>
              </>
            )}
            {!loading && !user && (
              <Link to="/login" className="btn btn-ghost btn-small">
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="container">
        <Outlet />
      </main>
      <footer className="site-footer">
        AI Capsule: Personal Prompt Library
        <br />
        CSE3CWA / CSE5006 Assignment 3, built with React and Express
      </footer>
    </div>
  );
}
