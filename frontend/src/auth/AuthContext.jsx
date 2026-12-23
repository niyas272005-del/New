import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from './authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [sessionError, setSessionError] = useState('');

  const checkSession = useCallback(async () => {
    try {
      const data = await authApi.getSession();
      setUser(data.user);
      setSessionError('');
    } catch (err) {
      setUser(null);
      // 401 simply means the visitor is not logged in yet
      if (err?.status === 401) {
        setSessionError('');
      } else {
        setSessionError(err?.message || 'Unable to verify your session.');
      }
    } finally {
      setIsInitializing(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    setSessionError('');
    setUser(data.user);
    return data.user;
  }, []);

  const signup = useCallback(async (payload) => {
    const data = await authApi.signup(payload);
    setSessionError('');
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setSessionError('');
    setUser(null);
  }, []);

  const clearUser = useCallback(() => {
    setSessionError('');
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      sessionError,
      login,
      signup,
      logout,
      clearUser,
      checkSession,
    }),
    [user, isInitializing, sessionError, login, signup, logout, clearUser, checkSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
