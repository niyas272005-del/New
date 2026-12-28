import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../api/adminApi';
import { useAuth } from '../auth/AuthContext';
import { Spinner } from '../auth/components/Spinner';
import { AdminShell } from '../components/AdminShell';
import { BRAND } from '../config/brand';

export function AdminDashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = `Dashboard — ${BRAND.name}`;
  }, []);

  const loadOverview = useCallback(async ({ refresh = false } = {}) => {
    setError('');
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const overviewRes = await adminApi.getOverview();
      setOverview(overviewRes.overview);
    } catch (err) {
      setError(err?.message || 'Unable to load dashboard overview. Please try again.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <AdminShell>
      <div className="admin-container">
        <div className="admin-header">
          <div>
            <p className="brand-name" style={{ textAlign: 'left', marginBottom: 4 }}>
              Admin Panel
            </p>
            <h1 className="admin-title">Welcome, {user?.name}</h1>
            <p className="auth-subtitle">
              Overview of your project accounts and system access.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => loadOverview({ refresh: true })}
            disabled={isLoading || isRefreshing}
          >
            {isRefreshing ? (
              <>
                <Spinner />
                <span>Refreshing...</span>
              </>
            ) : (
              'Refresh'
            )}
          </button>
        </div>

        {error ? (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
          </div>
        ) : null}

        {isLoading ? (
          <div className="panel-card panel-loading" role="status" aria-live="polite">
            <Spinner size="lg" />
            <span>Loading dashboard...</span>
          </div>
        ) : (
          <>
            <section className="stats-grid stats-grid-4" aria-label="Account summary">
              <article className="stat-card">
                <span className="stat-label">Total Accounts</span>
                <strong className="stat-value">{overview?.totalUsers ?? 0}</strong>
              </article>
              <article className="stat-card">
                <span className="stat-label">Active Users</span>
                <strong className="stat-value stat-value-active">
                  {overview?.activeUsers ?? 0}
                </strong>
              </article>
              <article className="stat-card">
                <span className="stat-label">Inactive Users</span>
                <strong className="stat-value stat-value-inactive">
                  {overview?.inactiveUsers ?? 0}
                </strong>
              </article>
              <article className="stat-card">
                <span className="stat-label">Admin Accounts</span>
                <strong className="stat-value">{overview?.adminCount ?? 0}</strong>
              </article>
            </section>

            <section className="quick-links-grid">
              <article className="panel-card">
                <div className="panel-header" style={{ marginBottom: 14 }}>
                  <h2 className="panel-title">Users</h2>
                  <p className="panel-subtitle">
                    View registered users, edit account details, or activate/deactivate access.
                  </p>
                </div>
                <Link className="btn btn-secondary btn-sm btn-link" to="/admin/users">
                  Open Users
                </Link>
              </article>

              <article className="panel-card">
                <div className="panel-header" style={{ marginBottom: 14 }}>
                  <h2 className="panel-title">Role Management</h2>
                  <p className="panel-subtitle">
                    Create new accounts, promote or demote roles, filter, and manage full CRUD.
                  </p>
                </div>
                <Link className="btn btn-primary btn-sm btn-link" to="/admin/roles" style={{ marginTop: 0 }}>
                  Manage Roles
                </Link>
              </article>
            </section>
          </>
        )}
      </div>
    </AdminShell>
  );
}
