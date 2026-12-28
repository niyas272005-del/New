import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api/adminApi';
import { useAuth } from '../auth/AuthContext';
import { PasswordInput } from '../auth/components/PasswordInput';
import { Spinner } from '../auth/components/Spinner';
import { ROLES } from '../auth/roles';
import { AdminShell } from '../components/AdminShell';
import { BRAND } from '../config/brand';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatDate(isoString, withTime = false) {
  if (!isoString) {
    return '—';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return withTime
    ? date.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
}

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
  const values = new Uint32Array(14);
  crypto.getRandomValues(values);
  return Array.from(values, (v) => chars[v % chars.length]).join('');
}

export function RoleManagementPage() {
  const { user: currentUser, checkSession } = useAuth();

  // Overview stats
  const [overview, setOverview] = useState(null);

  // Table state (server-side filtered)
  const [users, setUsers] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Notifications
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    role: ROLES.USER,
    isActive: true,
  });
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // View details modal
  const [viewUser, setViewUser] = useState(null);
  const [isLoadingView, setIsLoadingView] = useState(false);

  // Edit modal
  const [editModal, setEditModal] = useState(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editError, setEditError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Role change modal
  const [roleModal, setRoleModal] = useState(null); // { user, nextRole }
  const [isUpdatingRole, setIsUpdatingRole] = useState(false);

  // Delete modal
  const [deleteModal, setDeleteModal] = useState(null); // user
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    document.title = `Role Management — ${BRAND.name}`;
  }, []);

  // Debounce search input so server queries stay smooth
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadOverview = useCallback(async () => {
    const res = await adminApi.getOverview();
    setOverview(res.overview);
  }, []);

  const loadUsers = useCallback(
    async ({ refresh = false } = {}) => {
      setError('');
      if (refresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const [overviewRes, usersRes] = await Promise.all([
          adminApi.getOverview(),
          adminApi.getUsers({
            search: search || undefined,
            role: roleFilter !== 'ALL' ? roleFilter : undefined,
            status: statusFilter !== 'all' ? statusFilter : undefined,
          }),
        ]);
        setOverview(overviewRes.overview);
        setUsers(usersRes.users || []);
      } catch (err) {
        setError(err?.message || 'Unable to load role management data. Please try again.');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [search, roleFilter, statusFilter]
  );

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const anyModalBusy = isCreating || isSavingEdit || isUpdatingRole || isDeleting;

  // Close active modal on Escape when idle
  useEffect(() => {
    const hasOpenModal = Boolean(createOpen || viewUser || editModal || roleModal || deleteModal);
    if (!hasOpenModal || anyModalBusy) {
      return undefined;
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setCreateOpen(false);
        setViewUser(null);
        setEditModal(null);
        setRoleModal(null);
        setDeleteModal(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [createOpen, viewUser, editModal, roleModal, deleteModal, anyModalBusy]);

  const hasFilters = Boolean(search || roleFilter !== 'ALL' || statusFilter !== 'all');

  function clearFilters() {
    setSearchInput('');
    setSearch('');
    setRoleFilter('ALL');
    setStatusFilter('all');
  }

  // CREATE
  function openCreateModal() {
    setError('');
    setSuccess('');
    setCreateError('');
    setCreateForm({
      name: '',
      email: '',
      password: '',
      role: ROLES.USER,
      isActive: true,
    });
    setCreateOpen(true);
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    setCreateError('');
    const trimmedName = createForm.name.trim();
    const trimmedEmail = createForm.email.trim();

    if (!trimmedName) {
      setCreateError('Full name is required.');
      return;
    }
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setCreateError('Please enter a valid email address.');
      return;
    }
    if (createForm.password.length < 8) {
      setCreateError('Password must be at least 8 characters long.');
      return;
    }

    setIsCreating(true);
    try {
      const result = await adminApi.createUser({
        name: trimmedName,
        email: trimmedEmail,
        password: createForm.password,
        role: createForm.role,
        isActive: createForm.isActive,
      });
      setCreateOpen(false);
      setSuccess(result?.message || `Created account for ${trimmedEmail}.`);
      await loadUsers({ refresh: true });
    } catch (err) {
      setCreateError(err?.message || 'Unable to create user. Please try again.');
    } finally {
      setIsCreating(false);
    }
  }

  // READ SINGLE
  async function handleViewUser(target) {
    setError('');
    setViewUser(target);
    setIsLoadingView(true);
    try {
      const res = await adminApi.getUser(target.id);
      setViewUser(res.user);
    } catch (err) {
      setError(err?.message || 'Unable to fetch user details.');
    } finally {
      setIsLoadingView(false);
    }
  }

  // UPDATE DETAILS
  function openEditModal(target) {
    setError('');
    setSuccess('');
    setEditError('');
    setEditModal(target);
    setEditName(target.name);
    setEditEmail(target.email);
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!editModal) {
      return;
    }
    setEditError('');
    const trimmedName = editName.trim();
    const trimmedEmail = editEmail.trim();

    if (!trimmedName) {
      setEditError('Name cannot be empty.');
      return;
    }
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setEditError('Please enter a valid email address.');
      return;
    }

    setIsSavingEdit(true);
    try {
      const result = await adminApi.updateUser(editModal.id, {
        name: trimmedName,
        email: trimmedEmail,
      });
      setEditModal(null);
      setSuccess(result?.message || `Updated ${trimmedEmail}.`);
      await loadUsers({ refresh: true });
      if (currentUser?.id === result.user?.id) {
        await checkSession();
      }
    } catch (err) {
      setEditError(err?.message || 'Unable to update user. Please try again.');
    } finally {
      setIsSavingEdit(false);
    }
  }

  // UPDATE ROLE
  async function handleConfirmRoleChange() {
    if (!roleModal) {
      return;
    }
    setError('');
    setSuccess('');
    setIsUpdatingRole(true);
    try {
      const result = await adminApi.updateUserRole(roleModal.user.id, roleModal.nextRole);
      setRoleModal(null);
      setSuccess(result?.message || `Updated role to ${roleModal.nextRole}.`);
      await loadUsers({ refresh: true });
    } catch (err) {
      setRoleModal(null);
      setError(err?.message || 'Unable to change user role.');
    } finally {
      setIsUpdatingRole(false);
    }
  }

  // DELETE
  async function handleConfirmDelete() {
    if (!deleteModal) {
      return;
    }
    setError('');
    setSuccess('');
    setIsDeleting(true);
    try {
      const result = await adminApi.deleteUser(deleteModal.id);
      setDeleteModal(null);
      setSuccess(result?.message || `Deleted ${deleteModal.email}.`);
      await loadUsers({ refresh: true });
      await loadOverview().catch(() => {});
    } catch (err) {
      setDeleteModal(null);
      setError(err?.message || 'Unable to delete user.');
    } finally {
      setIsDeleting(false);
    }
  }

  const availableRoles = overview?.availableRoles || [ROLES.ADMIN, ROLES.USER];

  return (
    <AdminShell>
      <div className="admin-container">
        <div className="admin-header">
          <div>
            <p className="brand-name" style={{ textAlign: 'left', marginBottom: 4 }}>
              Admin Panel
            </p>
            <h1 className="admin-title">Role Management</h1>
            <p className="auth-subtitle">
              Create accounts, inspect user details, assign roles, and control account access.
            </p>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => loadUsers({ refresh: true })}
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
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ marginTop: 0 }}
              onClick={openCreateModal}
            >
              + Create New User
            </button>
          </div>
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

        {/* 5 Summary cards */}
        <section className="stats-grid stats-grid-5" aria-label="Role summary">
          <article className="stat-card">
            <span className="stat-label">Total Admins</span>
            <strong className="stat-value">
              {isLoading && !overview ? '—' : (overview?.adminCount ?? 0)}
            </strong>
          </article>
          <article className="stat-card">
            <span className="stat-label">Total Users</span>
            <strong className="stat-value">
              {isLoading && !overview ? '—' : (overview?.userCount ?? 0)}
            </strong>
          </article>
          <article className="stat-card">
            <span className="stat-label">Active Users</span>
            <strong className="stat-value stat-value-active">
              {isLoading && !overview ? '—' : (overview?.activeUsers ?? 0)}
            </strong>
          </article>
          <article className="stat-card">
            <span className="stat-label">Inactive Users</span>
            <strong className="stat-value stat-value-inactive">
              {isLoading && !overview ? '—' : (overview?.inactiveUsers ?? 0)}
            </strong>
          </article>
          <article className="stat-card">
            <span className="stat-label">Available Roles</span>
            <div className="stat-roles-row">
              {availableRoles.map((r) => (
                <span
                  key={r}
                  className={`role-badge ${
                    r === ROLES.ADMIN ? 'role-badge-admin' : 'role-badge-user'
                  }`}
                >
                  {r}
                </span>
              ))}
            </div>
          </article>
        </section>

        {/* Users CRUD table */}
        <section className="panel-card" aria-labelledby="role-table-heading">
          <div className="panel-header">
            <h2 id="role-table-heading" className="panel-title">
              Accounts &amp; Roles ({users.length})
            </h2>
            <p className="panel-subtitle">
              The primary admin account is protected from demotion, deactivation, and deletion.
            </p>
          </div>

          <div className="users-toolbar">
            <div className="search-wrap" style={{ maxWidth: 340 }}>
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
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>

            <div className="filter-controls">
              <select
                className="input filter-select"
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                }}
              >
                <option value="ALL">All Roles</option>
                <option value={ROLES.ADMIN}>ADMIN</option>
                <option value={ROLES.USER}>USER</option>
              </select>

              <select
                className="input filter-select"
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                }}
              >
                <option value="all">All Status</option>
                <option value="active">ACTIVE</option>
                <option value="inactive">INACTIVE</option>
              </select>

              {hasFilters ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={clearFilters}
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>

          {isLoading ? (
            <div className="skeleton-table" role="status" aria-label="Loading users">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="skeleton-row">
                  <div className="skeleton-bar skeleton-w-25" />
                  <div className="skeleton-bar skeleton-w-30" />
                  <div className="skeleton-bar skeleton-w-12" />
                  <div className="skeleton-bar skeleton-w-12" />
                  <div className="skeleton-bar skeleton-w-15" />
                </div>
              ))}
            </div>
          ) : users.length === 0 ? (
            <div className="panel-empty">
              <p style={{ margin: '0 0 12px' }}>
                {hasFilters
                  ? 'No accounts match your search or filters.'
                  : 'No accounts found.'}
              </p>
              {hasFilters ? (
                <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="users-table">
                  <thead>
                    <tr>
                      <th scope="col">User Name</th>
                      <th scope="col">Email</th>
                      <th scope="col">Role</th>
                      <th scope="col">Account Status</th>
                      <th scope="col">Created Date</th>
                      <th scope="col" className="th-actions">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((item) => {
                      const itemIsAdmin = item.role === ROLES.ADMIN;
                      const itemIsActive = item.isActive !== false;
                      const isPrimary = Boolean(item.isPrimaryAdmin);
                      const isSelf = currentUser?.id === item.id;
                      const isProtected = isPrimary || isSelf;
                      const nextRole = itemIsAdmin ? ROLES.USER : ROLES.ADMIN;

                      return (
                        <tr key={item.id} className={!itemIsActive ? 'row-inactive' : ''}>
                          <td className="td-name">
                            <div className="name-cell">
                              <span>{item.name}</span>
                              {isPrimary ? (
                                <span className="primary-pill">Primary</span>
                              ) : isSelf ? (
                                <span className="primary-pill pill-self">You</span>
                              ) : null}
                            </div>
                          </td>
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
                            <div className="inline-actions">
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={() => handleViewUser(item)}
                              >
                                View
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-xs"
                                onClick={() => openEditModal(item)}
                              >
                                Edit
                              </button>
                              {!isProtected ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-xs"
                                    onClick={() => setRoleModal({ user: item, nextRole })}
                                  >
                                    Make {nextRole}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger-outline btn-xs"
                                    onClick={() => setDeleteModal(item)}
                                  >
                                    Delete
                                  </button>
                                </>
                              ) : (
                                <span className="muted-label">Protected</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Create User Modal */}
      {createOpen ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!isCreating) setCreateOpen(false);
          }}
        >
          <div
            className="modal-card modal-card-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-user-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="create-user-title" className="modal-title">
              Create New User
            </h2>
            <p className="modal-desc">
              Passwords are hashed securely with bcrypt before saving to MongoDB Atlas.
            </p>

            {createError ? (
              <div className="alert alert-error" role="alert">
                <span>{createError}</span>
              </div>
            ) : null}

            <form className="modal-form" onSubmit={handleCreateSubmit} noValidate>
              <div className="field">
                <label className="field-label" htmlFor="create-name">
                  Full Name
                </label>
                <input
                  id="create-name"
                  type="text"
                  className="input"
                  placeholder="Jane Doe"
                  value={createForm.name}
                  onChange={(e) => {
                    setCreateForm((prev) => ({ ...prev, name: e.target.value }));
                    if (createError) setCreateError('');
                  }}
                  disabled={isCreating}
                  autoFocus
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="create-email">
                  Email
                </label>
                <input
                  id="create-email"
                  type="email"
                  className="input"
                  placeholder="jane@example.com"
                  value={createForm.email}
                  onChange={(e) => {
                    setCreateForm((prev) => ({ ...prev, email: e.target.value }));
                    if (createError) setCreateError('');
                  }}
                  disabled={isCreating}
                />
              </div>

              <div>
                <PasswordInput
                  id="create-password"
                  label="Password / Temporary Password"
                  value={createForm.password}
                  onChange={(e) => {
                    setCreateForm((prev) => ({ ...prev, password: e.target.value }));
                    if (createError) setCreateError('');
                  }}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  disabled={isCreating}
                />
                <button
                  type="button"
                  className="field-inline-link link-button"
                  onClick={() => {
                    setCreateForm((prev) => ({ ...prev, password: generateTempPassword() }));
                    if (createError) setCreateError('');
                  }}
                  disabled={isCreating}
                >
                  Generate secure temporary password
                </button>
              </div>

              <div className="modal-form-row">
                <div className="field">
                  <label className="field-label" htmlFor="create-role">
                    Role
                  </label>
                  <select
                    id="create-role"
                    className="input"
                    value={createForm.role}
                    onChange={(e) =>
                      setCreateForm((prev) => ({ ...prev, role: e.target.value }))
                    }
                    disabled={isCreating}
                  >
                    <option value={ROLES.USER}>USER</option>
                    <option value={ROLES.ADMIN}>ADMIN</option>
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="create-status">
                    Account Status
                  </label>
                  <select
                    id="create-status"
                    className="input"
                    value={createForm.isActive ? 'active' : 'inactive'}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        isActive: e.target.value === 'active',
                      }))
                    }
                    disabled={isCreating}
                  >
                    <option value="active">ACTIVE</option>
                    <option value="inactive">INACTIVE</option>
                  </select>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setCreateOpen(false)}
                  disabled={isCreating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: 0 }}
                  disabled={isCreating}
                >
                  {isCreating ? (
                    <>
                      <Spinner />
                      <span>Creating...</span>
                    </>
                  ) : (
                    'Create User'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* View User Details Modal */}
      {viewUser ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setViewUser(null)}>
          <div
            className="modal-card modal-card-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="view-user-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="view-user-title" className="modal-title">
              User Details
            </h2>
            {isLoadingView ? (
              <div className="panel-loading" style={{ minHeight: 140 }}>
                <Spinner size="lg" />
                <span>Fetching latest details...</span>
              </div>
            ) : (
              <dl className="detail-grid">
                <div className="detail-item">
                  <dt>Full Name</dt>
                  <dd>{viewUser.name}</dd>
                </div>
                <div className="detail-item">
                  <dt>Email</dt>
                  <dd>{viewUser.email}</dd>
                </div>
                <div className="detail-item">
                  <dt>Role</dt>
                  <dd>
                    <span
                      className={`role-badge ${
                        viewUser.role === ROLES.ADMIN ? 'role-badge-admin' : 'role-badge-user'
                      }`}
                    >
                      {viewUser.role}
                    </span>
                    {viewUser.isPrimaryAdmin ? (
                      <span className="primary-pill" style={{ marginLeft: 8 }}>
                        Primary Admin
                      </span>
                    ) : null}
                  </dd>
                </div>
                <div className="detail-item">
                  <dt>Account Status</dt>
                  <dd>
                    <span
                      className={`status-badge ${
                        viewUser.isActive !== false
                          ? 'status-badge-active'
                          : 'status-badge-inactive'
                      }`}
                    >
                      <span className="status-dot" aria-hidden="true" />
                      {viewUser.isActive !== false ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </dd>
                </div>
                <div className="detail-item">
                  <dt>Created</dt>
                  <dd>{formatDate(viewUser.createdAt, true)}</dd>
                </div>
                <div className="detail-item">
                  <dt>Last Updated</dt>
                  <dd>{formatDate(viewUser.updatedAt, true)}</dd>
                </div>
                <div className="detail-item detail-item-full">
                  <dt>User ID</dt>
                  <dd className="mono-id">{viewUser.id}</dd>
                </div>
              </dl>
            )}
            <div className="modal-actions" style={{ marginTop: 20 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setViewUser(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Edit User Modal */}
      {editModal ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!isSavingEdit) setEditModal(null);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rm-edit-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="rm-edit-title" className="modal-title">
              Edit User
            </h2>
            <p className="modal-desc">
              Update name or email for <strong>{editModal.email}</strong>. Use the Role button to
              change permissions.
            </p>

            {editError ? (
              <div className="alert alert-error" role="alert">
                <span>{editError}</span>
              </div>
            ) : null}

            <form className="modal-form" onSubmit={handleSaveEdit} noValidate>
              <div className="field">
                <label className="field-label" htmlFor="rm-edit-name">
                  Full Name
                </label>
                <input
                  id="rm-edit-name"
                  type="text"
                  className="input"
                  value={editName}
                  onChange={(e) => {
                    setEditName(e.target.value);
                    if (editError) setEditError('');
                  }}
                  disabled={isSavingEdit}
                  autoFocus
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="rm-edit-email">
                  Email
                </label>
                <input
                  id="rm-edit-email"
                  type="email"
                  className="input"
                  value={editEmail}
                  onChange={(e) => {
                    setEditEmail(e.target.value);
                    if (editError) setEditError('');
                  }}
                  disabled={isSavingEdit}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditModal(null)}
                  disabled={isSavingEdit}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  style={{ marginTop: 0 }}
                  disabled={isSavingEdit}
                >
                  {isSavingEdit ? (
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

      {/* Change Role Confirmation Modal */}
      {roleModal ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!isUpdatingRole) setRoleModal(null);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="role-modal-title" className="modal-title">
              Change user role?
            </h2>
            <p className="modal-desc">
              Change <strong>{roleModal.user.name}</strong> ({roleModal.user.email}) from{' '}
              <strong>{roleModal.user.role}</strong> to <strong>{roleModal.nextRole}</strong>?
              Their active sessions will be signed out so the new permissions take effect
              immediately.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setRoleModal(null)}
                disabled={isUpdatingRole}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ marginTop: 0 }}
                onClick={handleConfirmRoleChange}
                disabled={isUpdatingRole}
              >
                {isUpdatingRole ? (
                  <>
                    <Spinner />
                    <span>Updating...</span>
                  </>
                ) : (
                  `Change to ${roleModal.nextRole}`
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Delete Confirmation Modal */}
      {deleteModal ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => {
            if (!isDeleting) setDeleteModal(null);
          }}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rm-delete-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="rm-delete-title" className="modal-title">
              Delete account?
            </h2>
            <p className="modal-desc">
              This will permanently remove <strong>{deleteModal.name}</strong> ({deleteModal.email})
              and invalidate all of their active sessions. This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setDeleteModal(null)}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <>
                    <Spinner />
                    <span>Deleting...</span>
                  </>
                ) : (
                  'Delete User'
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AdminShell>
  );
}
