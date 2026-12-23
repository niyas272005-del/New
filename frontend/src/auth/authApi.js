const API_BASE = import.meta.env.VITE_API_URL || '';

export const SERVER_UNREACHABLE_MESSAGE =
  'Unable to reach the server. Please make sure the backend is running and try again.';

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  let response;

  try {
    response = await fetch(url, {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new ApiError(SERVER_UNREACHABLE_MESSAGE, 0);
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const data = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    // When Vite's dev proxy cannot connect to Express, it returns 500/502/504 without JSON
    if ([502, 503, 504].includes(response.status) || (response.status >= 500 && !data?.message)) {
      throw new ApiError(SERVER_UNREACHABLE_MESSAGE, response.status);
    }

    throw new ApiError(
      data?.message || 'Something went wrong. Please try again.',
      response.status
    );
  }

  return data;
}

export const authApi = {
  getSession() {
    return request('/api/auth/me', { method: 'GET' });
  },

  login({ email, password }) {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  signup({ name, email, password, confirmPassword }) {
    return request('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, confirmPassword }),
    });
  },

  logout() {
    return request('/api/auth/logout', { method: 'POST' });
  },

  forgotPassword({ email }) {
    return request('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  resetPassword({ token, password, confirmPassword }) {
    return request('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password, confirmPassword }),
    });
  },
};
