import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext';
import { GuestRoute } from './auth/GuestRoute';
import { ForgotPasswordPage } from './auth/pages/ForgotPasswordPage';
import { LoginPage } from './auth/pages/LoginPage';
import { ResetPasswordPage } from './auth/pages/ResetPasswordPage';
import { SignupPage } from './auth/pages/SignupPage';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { getDefaultRouteForRole, ROLES } from './auth/roles';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { HomePage } from './pages/HomePage';
import { RoleManagementPage } from './pages/RoleManagementPage';

function RoleHomeRedirect() {
  const { role } = useAuth();
  return <Navigate to={getDefaultRouteForRole(role)} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Guest-only routes (logged-in users redirect to their role dashboard) */}
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
          </Route>

          {/* Accessible whether logged in or logged out (e.g. clicking an email link) */}
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Authenticated routes (any valid role: USER or ADMIN) */}
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<RoleHomeRedirect />} />
            <Route path="/dashboard" element={<HomePage />} />
          </Route>

          {/* Admin-only routes (USER accounts are redirected to /dashboard) */}
          <Route element={<ProtectedRoute allowedRoles={[ROLES.ADMIN]} />}>
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/admin/roles" element={<RoleManagementPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
