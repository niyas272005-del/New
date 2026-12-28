import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { Spinner } from './components/Spinner';
import { getDefaultRouteForRole } from './roles';

export function GuestRoute() {
  const { isAuthenticated, isInitializing, role } = useAuth();

  if (isInitializing) {
    return (
      <div className="session-loader" role="status" aria-live="polite">
        <Spinner size="lg" />
        <span>Loading...</span>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={getDefaultRouteForRole(role)} replace />;
  }

  return <Outlet />;
}
