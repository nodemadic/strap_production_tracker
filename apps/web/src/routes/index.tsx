import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from '@/pages/Login/LoginPage';
import { DashboardPage } from '@/pages/Dashboard/DashboardPage';
import { ComponentListPage } from '@/pages/Components/ComponentListPage';
import { CreateComponentPage } from '@/pages/Components/CreateComponentPage';
import { EditComponentPage } from '@/pages/Components/EditComponentPage';
import { InventoryDashboard } from '@/pages/Inventory/InventoryDashboard';
import { InventoryDashboardTest } from '@/pages/Inventory/InventoryDashboardTest';
import { PCBFlashingPage } from '@/pages/Inventory/PCBFlashing';
import { CompatibilityPage } from '@/pages/Inventory/Compatibility';
import { WorkflowBuilder } from '@/pages/Workflows/WorkflowBuilder';
import { WorkflowsPage } from '@/pages/Workflows/WorkflowsPage';
import { WorkflowLibrary } from '@/pages/Workflows/WorkflowLibrary';
import { WorkflowImport } from '@/pages/Workflows/WorkflowImport';
import { KanbanBoard } from '@/pages/Production/KanbanBoard';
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
            <Route path="/production" element={<WorkflowsPage />} />
            <Route path="/production/kanban/:workflowId" element={<KanbanBoard />} />
            <Route path="/components" element={<ComponentListPage />} />
            <Route path="/components/new" element={<CreateComponentPage />} />
            <Route path="/components/:id/edit" element={<EditComponentPage />} />
            <Route path="/inventory" element={<InventoryDashboard />} />
            <Route path="/inventory/pcb-flashing" element={<PCBFlashingPage />} />
            <Route path="/inventory/compatibility" element={<CompatibilityPage />} />
          </Route>

          {/* Workflow routes - Engineer/Admin only */}
          <Route element={<AuthGuard requiredRole={['Engineer', 'Admin']} />}>
            <Route element={<MainLayout />}>
              <Route path="/workflows" element={<WorkflowsPage />} />
              <Route path="/workflows/library" element={<WorkflowLibrary />} />
              <Route path="/workflows/import" element={<WorkflowImport />} />
              <Route path="/workflows/new" element={<WorkflowBuilder />} />
              <Route path="/workflows/:id" element={<WorkflowBuilder />} />
              <Route path="/workflows/:id/edit" element={<WorkflowBuilder />} />
              <Route
                path="/workflows/:id/analytics"
                element={
                  <PlaceholderPage
                    title="Workflow Analytics"
                    description="Analytics page - integrate WorkflowAnalytics component"
                  />
                }
              />
              <Route
                path="/workflows/:id/versions"
                element={
                  <PlaceholderPage
                    title="Version History"
                    description="Version history page - integrate WorkflowVersionHistory component"
                  />
                }
              />
            </Route>
          </Route>

          <Route element={<MainLayout />}>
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
