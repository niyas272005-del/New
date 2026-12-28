import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Spinner } from '../auth/components/Spinner';
import { BRAND } from '../config/brand';

function DashboardIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', end: true, Icon: DashboardIcon },
  { to: '/admin/users', label: 'Users', end: false, Icon: UsersIcon },
  { to: '/admin/roles', label: 'Role Management', end: false, Icon: ShieldIcon },
];

export function AdminShell({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
    <div className="admin-shell">
      {/* Mobile top bar */}
      <header className="admin-mobile-header">
        <button
          type="button"
          className="icon-btn"
          aria-label="Open navigation menu"
          onClick={() => setSidebarOpen(true)}
        >
          <MenuIcon />
        </button>
        <div className="role-nav-brand">
          <div className="brand-mark brand-mark-sm" aria-hidden="true">
            {BRAND.mark}
          </div>
          <span className="role-nav-title">{BRAND.name}</span>
        </div>
        <span className="role-badge role-badge-admin">ADMIN</span>
      </header>

      {/* Mobile backdrop */}
      {sidebarOpen ? (
        <div
          className="sidebar-backdrop"
          role="presentation"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      {/* Sidebar */}
      <aside className={`admin-sidebar${sidebarOpen ? ' open' : ''}`} aria-label="Admin sidebar">
        <div className="sidebar-top">
          <div className="sidebar-brand">
            <div className="brand-mark brand-mark-sm" aria-hidden="true">
              {BRAND.mark}
            </div>
            <div className="sidebar-brand-text">
              <span className="role-nav-title">{BRAND.name}</span>
              <span className="sidebar-sub">Admin Console</span>
            </div>
            <button
              type="button"
              className="icon-btn sidebar-close-btn"
              aria-label="Close navigation menu"
              onClick={() => setSidebarOpen(false)}
            >
              <CloseIcon />
            </button>
          </div>

          <nav className="sidebar-nav" aria-label="Admin navigation">
            {NAV_ITEMS.map(({ to, label, end, Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar" aria-hidden="true">
              {(user?.name || 'A').charAt(0).toUpperCase()}
            </div>
            <div className="sidebar-user-meta">
              <span className="sidebar-user-name">{user?.name}</span>
              <span className="sidebar-user-email" title={user?.email}>
                {user?.email}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm sidebar-logout"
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
      </aside>

      <main className="admin-content">{children}</main>
    </div>
  );
}
