import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Spinner } from '../auth/components/Spinner';
import { BRAND } from '../config/brand';

export function HomePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = `Home — ${BRAND.name}`;
  }, []);

  async function handleLogout() {
    setError('');
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err?.message || 'Unable to log out right now. Please try again.');
      setIsLoggingOut(false);
    }
  }

  return (
    <main className="page-shell">
      <section className="home-card" aria-labelledby="home-title">
        <div className="brand-header" style={{ marginBottom: 14 }}>
          <div className="brand-mark" aria-hidden="true">
            {BRAND.mark}
          </div>
        </div>

        <span className="home-badge">{BRAND.name}</span>

        <h1 id="home-title" className="home-title">
          Welcome, {user?.name}
        </h1>
        <p className="home-email">{user?.email}</p>

        <div className="home-placeholder">
          You are signed in securely. Add your project screens and features here in{' '}
          <code>frontend/src/pages/HomePage.jsx</code> or mount additional routes inside{' '}
          <code>ProtectedRoute</code> in <code>frontend/src/App.jsx</code>.
        </div>

        {error ? (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
          </div>
        ) : null}

        <div className="home-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? (
              <>
                <Spinner />
                <span>Logging out...</span>
              </>
            ) : (
              'Logout'
            )}
          </button>
        </div>
      </section>
    </main>
  );
}
