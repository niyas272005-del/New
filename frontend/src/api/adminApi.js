import { apiRequest } from '../auth/authApi';

function buildQueryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value));
    }
  });
  const str = query.toString();
  return str ? `?${str}` : '';
}

export const adminApi = {
  getOverview() {
    return apiRequest('/api/admin/overview', { method: 'GET' });
  },

  getUsers(params) {
    return apiRequest(`/api/admin/users${buildQueryString(params)}`, { method: 'GET' });
  },

  getUser(userId) {
    return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}`, { method: 'GET' });
  },

  createUser({ name, email, password, role, isActive }) {
    return apiRequest('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, role, isActive }),
    });
  },

  updateUser(userId, { name, email }) {
    return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      body: JSON.stringify({ name, email }),
    });
  },

  updateUserRole(userId, role) {
    return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  updateUserStatus(userId, isActive) {
    return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
  },

  deleteUser(userId) {
    return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
  },
};
