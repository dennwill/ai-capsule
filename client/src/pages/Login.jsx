import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

export default function Login() {
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      window.location.replace('/api/auth/github');
    }
  }, [loading, user]);

  if (user) return <Navigate to="/dashboard" replace />;
  return <p className="status">Redirecting to GitHub...</p>;
}
