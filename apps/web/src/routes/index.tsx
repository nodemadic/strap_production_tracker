import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from '@/pages/Login/LoginPage';
import { DashboardPage } from '@/pages/Dashboard/DashboardPage';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';
import { AuthGuard } from './guards/AuthGuard';
import { MainLayout } from './layouts/MainLayout';
import { useAuthStore } from '@/stores/authStore';

/**
 * Main application router
 */
export const AppRouter = () => {
  const { isAuthenticated } = useAuthStore();

  return (
    <BrowserRouter>
      <Routes>
        {/* Public route */}
        <Route
          path="/login"
          element={
            isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />
          }
        />

        {/* Protected routes with MainLayout */}
        <Route element={<AuthGuard />}>
          <Route element={<MainLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route
              path="/kanban"
              element={
                <PlaceholderPage
                  title="Kanban Board"
                  description="Production workflow tracking"
                />
              }
            />
            <Route
              path="/components"
              element={
                <PlaceholderPage
                  title="Components"
                  description="Component inventory management"
                />
              }
            />
            <Route
              path="/workflows"
              element={
                <PlaceholderPage
                  title="Workflows"
                  description="Workflow template management"
                />
              }
            />
            <Route
              path="/orders"
              element={
                <PlaceholderPage
                  title="Orders"
                  description="Order management"
                />
              }
            />
            <Route
              path="/unauthorized"
              element={
                <PlaceholderPage
                  title="Unauthorized"
                  description="You do not have permission to access this resource"
                />
              }
            />
          </Route>
        </Route>

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
