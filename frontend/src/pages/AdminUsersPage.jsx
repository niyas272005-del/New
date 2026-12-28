import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminApi } from '../api/adminApi';
import { useAuth } from '../auth/AuthContext';
import { Spinner } from '../auth/components/Spinner';
import { ROLES } from '../auth/roles';
import { AdminShell } from '../components/AdminShell';
import { BRAND } from '../config/brand';

function formatDate(isoString) {
  if (!isoString) {
    return '—';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'inactive', label: 'Inactive' },
];

export function AdminUsersPage() {
  const { user, checkSession } = useAuth();
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Filters & search
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Edit modal state
  const [editModal, setEditModal] = useState(null); // user object
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editError, setEditError] = useState('');
  const [savingId, setSavingId] = useState(null);

  // Status confirmation modal state
  const [statusModal, setStatusModal] = useState(null); // { user, nextIsActive }
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  // Delete state
  const [deletingId, setDeletingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  // Feedback
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    document.title = `Users — ${BRAND.name}`;
  }, []);

  const loadUsers = useCallback(async ({ refresh = false } = {}) => {
    setError('');
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    try {
      const usersRes = await adminApi.getUsers();
      setUsers(usersRes.users || []);
    } catch (err) {
      setError(err?.message || 'Unable to load users. Please try again.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Close confirmation or edit modal with Escape when idle
  useEffect(() => {
    const hasModal = Boolean(statusModal || editModal);
    const isModalBusy = Boolean(updatingStatusId || savingId);
    if (!hasModal || isModalBusy) {
      return undefined;
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setStatusModal(null);
        setEditModal(null);
        setEditError('');
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [statusModal, editModal, updatingStatusId, savingId]);

  const counts = useMemo(() => {
    const active = users.filter((u) => u.isActive !== false).length;
    return {
      all: users.length,
      active,
      inactive: users.length - active,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return users.filter((item) => {
      const active = item.isActive !== false;
      if (statusFilter === 'active' && !active) {
        return false;
      }
      if (statusFilter === 'inactive' && active) {
        return false;
      }
      if (query) {
        const matchesName = item.name?.toLowerCase().includes(query);
        const matchesEmail = item.email?.toLowerCase().includes(query);
        return Boolean(matchesName || matchesEmail);
      }
      return true;
    });
  }, [users, statusFilter, searchQuery]);

  const hasActiveFilters = statusFilter !== 'all' || searchQuery.trim().length > 0;
  const isBusy = deletingId !== null || savingId !== null || updatingStatusId !== null;

  function openEditModal(targetUser) {
    setError('');
    setSuccess('');
    setEditError('');
    setConfirmDeleteId(null);
    setEditModal(targetUser);
    setEditName(targetUser.name);
    setEditEmail(targetUser.email);
  }

  function closeEditModal() {
    setEditModal(null);
    setEditName('');
    setEditEmail('');
    setEditError('');
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!editModal) {
      return;
    }

    setEditError('');
    setSuccess('');
    const trimmedName = editName.trim();
    const trimmedEmail = editEmail.trim();

    if (!trimmedName) {
      setEditError('Name cannot be empty.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEditError('Please enter a valid email address.');
      return;
    }

    setSavingId(editModal.id);
    try {
      const result = await adminApi.updateUser(editModal.id, {
        name: trimmedName,
        email: trimmedEmail,
      });
      const updated = result.user;
      closeEditModal();
      setSuccess(result?.message || `Updated ${updated.email}.`);
      await loadUsers({ refresh: true });
      if (user?.id === updated.id) {
        await checkSession();
      }
    } catch (err) {
      setEditError(err?.message || 'Unable to update user. Please try again.');
    } finally {
      setSavingId(null);
    }
  }

  function openStatusModal(targetUser, nextIsActive) {
    setError('');
    setSuccess('');
    setConfirmDeleteId(null);
    closeEditModal();
    setStatusModal({ user: targetUser, nextIsActive });
  }

  async function handleConfirmStatusChange() {
    if (!statusModal) {
      return;
    }
    const { user: targetUser, nextIsActive } = statusModal;
    setError('');
    setSuccess('');
    setUpdatingStatusId(targetUser.id);

    try {
      const result = await adminApi.updateUserStatus(targetUser.id, nextIsActive);
      setStatusModal(null);
      setSuccess(
        result?.message ||
          `${targetUser.email} has been ${nextIsActive ? 'activated' : 'deactivated'}.`
      );
      await loadUsers({ refresh: true });
    } catch (err) {
      setStatusModal(null);
      setError(err?.message || 'Unable to update account status. Please try again.');
    } finally {
      setUpdatingStatusId(null);
    }
  }

  async function handleDeleteUser(targetUser) {
    setError('');
    setSuccess('');
    setDeletingId(targetUser.id);
    try {
      const result = await adminApi.deleteUser(targetUser.id);
      setConfirmDeleteId(null);
      setSuccess(result?.message || `Removed ${targetUser.email}.`);
      await loadUsers({ refresh: true });
    } catch (err) {
      setError(err?.message || 'Unable to delete user. Please try again.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <AdminShell>
      <div className="admin-container">
          <div className="admin-header">
            <div>
              <p className="brand-name" style={{ textAlign: 'left', marginBottom: 4 }}>
                Admin Panel
              </p>
              <h1 className="admin-title">Users</h1>
              <p className="auth-subtitle">
                Manage registered accounts, control active status, and review access.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => loadUsers({ refresh: true })}
              disabled={isLoading || isRefreshing || isBusy}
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

          {success ? (
            <div className="alert alert-success" role="status" aria-live="polite">
              <span>{success}</span>
            </div>
          ) : null}

          {isLoading ? (
            <div className="panel-card panel-loading" role="status" aria-live="polite">
              <Spinner size="lg" />
              <span>Loading users...</span>
            </div>
          ) : (
            <section className="panel-card" aria-labelledby="users-table-heading">
              <div className="panel-header panel-header-flex">
                <div>
                  <h2 id="users-table-heading" className="panel-title">
                    Registered Users ({filteredUsers.length}
                    {hasActiveFilters ? ` of ${users.length}` : ''})
                  </h2>
                  <p className="panel-subtitle">
                    Deactivated users are signed out immediately and cannot log back in until
                    reactivated.
                  </p>
                </div>
              </div>

              <div className="users-toolbar">
                <div className="filter-tabs" role="tablist" aria-label="Filter users by status">
                  {STATUS_FILTERS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={statusFilter === tab.id}
                      className={`filter-tab${statusFilter === tab.id ? ' active' : ''}`}
                      onClick={() => setStatusFilter(tab.id)}
                    >
                      <span>{tab.label}</span>
                      <span className="filter-count">{counts[tab.id]}</span>
                    </button>
                  ))}
                </div>

                <div className="search-wrap">
                  <svg
                    className="search-icon"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <input
                    type="search"
                    className="input search-input"
                    placeholder="Search by name or email..."
                    aria-label="Search users by name or email"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              {users.length === 0 ? (
                <div className="panel-empty">
                  <p style={{ margin: 0 }}>No registered users found yet.</p>
                </div>
              ) : filteredUsers.length === 0 ? (
                <div className="panel-empty">
                  <p style={{ margin: '0 0 12px' }}>
                    No users match your current search or status filter.
                  </p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setStatusFilter('all');
                      setSearchQuery('');
                    }}
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="users-table">
                    <thead>
                      <tr>
                        <th scope="col">Name</th>
                        <th scope="col">Email</th>
                        <th scope="col">Role</th>
                        <th scope="col">Account Status</th>
                        <th scope="col">Joined</th>
                        <th scope="col" className="th-actions">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((item) => {
                        const itemIsAdmin = item.role === ROLES.ADMIN;
                        const itemIsActive = item.isActive !== false;
                        const isSelf = user?.id === item.id;
                        const isUpdatingStatus = updatingStatusId === item.id;
                        const isConfirming = confirmDeleteId === item.id;
                        const isDeleting = deletingId === item.id;

                        return (
                          <tr key={item.id} className={!itemIsActive ? 'row-inactive' : ''}>
                            <td className="td-name">{item.name}</td>
                            <td className="td-email">{item.email}</td>
                            <td>
                              <span
                                className={`role-badge ${
                                  itemIsAdmin ? 'role-badge-admin' : 'role-badge-user'
                                }`}
                              >
                                {item.role}
                              </span>
                            </td>
                            <td>
                              <span
                                className={`status-badge ${
                                  itemIsActive ? 'status-badge-active' : 'status-badge-inactive'
                                }`}
                              >
                                <span className="status-dot" aria-hidden="true" />
                                {itemIsActive ? 'ACTIVE' : 'INACTIVE'}
                              </span>
                            </td>
                            <td className="td-date">{formatDate(item.createdAt)}</td>
                            <td className="td-actions">
                              {isConfirming ? (
                                <div className="inline-actions">
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-xs"
                                    onClick={() => handleDeleteUser(item)}
                                    disabled={isDeleting}
                                  >
                                    {isDeleting ? <Spinner /> : 'Confirm'}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-xs"
                                    onClick={() => setConfirmDeleteId(null)}
                                    disabled={isDeleting}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <div className="inline-actions">
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-xs"
                                    onClick={() => openEditModal(item)}
                                    disabled={isBusy}
                                  >
                                    Edit
                                  </button>
                                  {!itemIsAdmin && !isSelf ? (
                                    <>
                                      <button
                                        type="button"
                                        className={`btn btn-xs ${
                                          itemIsActive ? 'btn-deactivate' : 'btn-activate'
                                        }`}
                                        onClick={() => openStatusModal(item, !itemIsActive)}
                                        disabled={isBusy}
                                      >
                                        {isUpdatingStatus ? (
                                          <Spinner />
                                        ) : itemIsActive ? (
                                          'Deactivate'
                                        ) : (
                                          'Activate'
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-secondary btn-xs"
                                        onClick={() => {
                                          setSuccess('');
                                          closeEditModal();
                                          setConfirmDeleteId(item.id);
                                        }}
                                        disabled={isBusy}
                                      >
                                        Delete
                                      </button>
                                    </>
                                  ) : (
                                    <span className="muted-label">Protected</span>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
      </div>

      {editModal ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!savingId) {
              closeEditModal();
            }
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-modal-title"
            aria-describedby="edit-modal-desc"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="edit-modal-title" className="modal-title">
              Edit user
            </h2>
            <p id="edit-modal-desc" className="modal-desc">
              Update the name or email address for <strong>{editModal.email}</strong>. Role and
              password cannot be changed here.
            </p>

            {editError ? (
              <div className="alert alert-error" role="alert">
                <span>{editError}</span>
              </div>
            ) : null}

            <form className="modal-form" onSubmit={handleSaveEdit} noValidate>
              <div className="field">
                <label className="field-label" htmlFor="edit-user-name">
                  Name
                </label>
                <input
                  id="edit-user-name"
                  type="text"
                  className="input"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (editError) {
                      setEditError('');
                    }
                  }}
                  disabled={Boolean(savingId)}
                  autoFocus
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="edit-user-email">
                  Email
                </label>
                <input
                  id="edit-user-email"
                  type="email"
                  className="input"
                  value={editEmail}
                  onChange={(e) => {
                    setEditEmail(e.target.value);
                    if (editError) {
                      setEditError('');
                    }
                  }}
                  disabled={Boolean(savingId)}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={closeEditModal}
                  disabled={Boolean(savingId)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: 0 }}
                  disabled={Boolean(savingId)}
                >
                  {savingId ? (
                    <>
                      <Spinner />
                      <span>Saving...</span>
                    </>
                  ) : (
                    'Save changes'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {statusModal ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!updatingStatusId) {
              setStatusModal(null);
            }
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="status-modal-title"
            aria-describedby="status-modal-desc"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="status-modal-title" className="modal-title">
              {statusModal.nextIsActive ? 'Activate account?' : 'Deactivate account?'}
            </h2>
            <p id="status-modal-desc" className="modal-desc">
              {statusModal.nextIsActive ? (
                <>
                  <strong>{statusModal.user.name}</strong> ({statusModal.user.email}) will be able
                  to log in and access their dashboard again.
                </>
              ) : (
                <>
                  <strong>{statusModal.user.name}</strong> ({statusModal.user.email}) will be
                  signed out immediately and blocked from logging in until you reactivate their
                  account.
                </>
              )}
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setStatusModal(null)}
                disabled={Boolean(updatingStatusId)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`btn btn-sm ${statusModal.nextIsActive ? 'btn-success' : 'btn-danger'}`}
                onClick={handleConfirmStatusChange}
                disabled={Boolean(updatingStatusId)}
              >
                {updatingStatusId ? (
                  <>
                    <Spinner />
                    <span>{statusModal.nextIsActive ? 'Activating...' : 'Deactivating...'}</span>
                  </>
                ) : statusModal.nextIsActive ? (
                  'Activate'
                ) : (
                  'Deactivate'
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AdminShell>
  );
}
