import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import type { UserRole } from '@shared/types';

interface AuthGuardProps {
  requiredRole?: UserRole[];
  fallbackPath?: string;
}

/**
 * Protected route guard component
 * Redirects to login if not authenticated
 * Optionally checks for required roles
 */
export const AuthGuard = ({ requiredRole, fallbackPath = '/login' }: AuthGuardProps) => {
  const { user, isAuthenticated } = useAuthStore();

  // Check authentication
  if (!isAuthenticated) {
    return <Navigate to={fallbackPath} replace />;
  }

  // Check role-based access if required roles specified
  if (requiredRole && user && !requiredRole.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  // Render child routes if authenticated and authorized
  return <Outlet />;
};
