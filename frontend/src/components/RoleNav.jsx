import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Spinner } from '../auth/components/Spinner';
import { BRAND } from '../config/brand';

export function RoleNav() {
  const { user, role, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } catch {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="role-nav-wrap">
      <div className="role-nav">
        <div className="role-nav-brand">
          <div className="brand-mark brand-mark-sm" aria-hidden="true">
            {BRAND.mark}
          </div>
          <span className="role-nav-title">{BRAND.name}</span>
          <span className={`role-badge ${isAdmin ? 'role-badge-admin' : 'role-badge-user'}`}>
            {role}
          </span>
        </div>

        <nav className="role-nav-links" aria-label="Primary navigation">
          {isAdmin ? (
            <>
              <NavLink
                to="/admin"
                end
                className={({ isActive }) => `role-nav-link${isActive ? ' active' : ''}`}
              >
                Dashboard
              </NavLink>
              <NavLink
                to="/admin/users"
                className={({ isActive }) => `role-nav-link${isActive ? ' active' : ''}`}
              >
                Users
              </NavLink>
            </>
          ) : (
            <NavLink
              to="/dashboard"
              className={({ isActive }) => `role-nav-link${isActive ? ' active' : ''}`}
            >
              Dashboard
            </NavLink>
          )}
        </nav>

        <div className="role-nav-actions">
          <span className="role-nav-user" title={user?.email}>
            {user?.name}
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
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
      </div>
    </header>
  );
}
