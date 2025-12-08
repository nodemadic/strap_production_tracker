import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from '@/pages/Login/LoginPage';
import { DashboardPage } from '@/pages/Dashboard/DashboardPage';
import { ComponentListPage } from '@/pages/Components/ComponentListPage';
import { CreateComponentPage } from '@/pages/Components/CreateComponentPage';
import { EditComponentPage } from '@/pages/Components/EditComponentPage';
import { PCBFlashingPage } from '@/pages/Inventory/PCBFlashing';
import { CompatibilityPage } from '@/pages/Inventory/Compatibility';
import { WorkflowBuilder } from '@/pages/Workflows/WorkflowBuilder';
import { WorkflowLibrary } from '@/pages/Workflows/WorkflowLibrary';
import { WorkflowImport } from '@/pages/Workflows/WorkflowImport';
import { ProductionPage } from '@/pages/Production/ProductionPage';
import { KanbanBoard } from '@/pages/Production/KanbanBoard';
import { OrderList } from '@/pages/Orders/OrderList';
import { OrderDetail } from '@/pages/Orders/OrderDetail';
import { StrapSearchPage } from '@/pages/Search/StrapSearchPage';
import { SignedOutStrapsPage } from '@/pages/SignedOutStraps';
import { ProductLineList, ProductLineDetail, ProductLineCreate } from '@/pages/ProductLines';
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
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <Routes>
        {/* Public route */}
        <Route
          path="/login"
          element={
            isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />
          }
        />

        {/* Protected routes with MainLayout */}
        {/* Order Management routes - OrderManagement/Admin only (Story 5.1) */}
        {/* Orders is now the home page */}
        <Route element={<AuthGuard requiredRole={['OrderManagement', 'Admin']} />}>
          <Route element={<MainLayout />}>
            <Route path="/" element={<OrderList />} />
            <Route path="/orders" element={<OrderList />} />
            <Route path="/orders/:id" element={<OrderDetail />} />
          </Route>
        </Route>

        <Route element={<AuthGuard />}>
          <Route element={<MainLayout />}>
            {/* Completed Straps / Finished Inventory */}
            <Route path="/inventory" element={<DashboardPage />} />
            <Route path="/production" element={<ProductionPage />} />
            <Route path="/production/kanban/:workflowId" element={<KanbanBoard />} />
            <Route path="/components" element={<ComponentListPage />} />
            <Route path="/components/new" element={<CreateComponentPage />} />
            <Route path="/components/:id/edit" element={<EditComponentPage />} />
            <Route path="/inventory/pcb-flashing" element={<PCBFlashingPage />} />
            <Route path="/inventory/compatibility" element={<CompatibilityPage />} />
            {/* Story 5.3: Advanced Component Search - accessible to all authenticated users */}
            <Route path="/search" element={<StrapSearchPage />} />
            {/* Story 5.7: Signed-Out Straps Dashboard - accessible to all authenticated users */}
            <Route path="/signed-out-straps" element={<SignedOutStrapsPage />} />
          </Route>

          {/* Workflow routes - Engineer/Admin only */}
          {/* Story 4.5.4: Removed /workflows route (AC #1) - users access workflows through Production or Library */}
          <Route element={<AuthGuard requiredRole={['Engineer', 'Admin']} />}>
            <Route element={<MainLayout />}>
              {/* /workflows redirects to Production page */}
              <Route path="/workflows" element={<Navigate to="/production" replace />} />
              <Route path="/workflows/library" element={<WorkflowLibrary />} />
              <Route path="/workflows/import" element={<WorkflowImport />} />
              {/* Note: /workflows/new must come before /workflows/:id to match correctly */}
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

          {/* Product Line routes - Engineer/Admin for write operations (Story 5.4) */}
          <Route element={<AuthGuard requiredRole={['Engineer', 'Admin']} />}>
            <Route element={<MainLayout />}>
              <Route path="/product-lines/new" element={<ProductLineCreate />} />
            </Route>
          </Route>

          {/* Product Line routes - All authenticated users for read (Story 5.4) */}
          <Route element={<MainLayout />}>
            <Route path="/product-lines" element={<ProductLineList />} />
            <Route path="/product-lines/:id" element={<ProductLineDetail />} />
          </Route>

          <Route element={<MainLayout />}>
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
