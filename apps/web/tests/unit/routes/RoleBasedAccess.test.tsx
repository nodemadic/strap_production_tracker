import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MainLayout } from '@/routes/layouts/MainLayout';
import { useAuthStore } from '@/stores/authStore';
import type { AuthenticatedUser, UserRole } from '@shared/types';

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('Role-Based Access Control', () => {
  beforeEach(() => {
    const { logout } = useAuthStore.getState();
    logout();
  });

  const createMockUser = (role: UserRole): AuthenticatedUser => ({
    id: '1',
    email: 'test@example.com',
    name: 'Test User',
    role,
    lastLoginAt: null,
  });

  it('should show only Dashboard for Technician role', () => {
    const { setAuth } = useAuthStore.getState();
    setAuth(createMockUser('Technician'), 'token');

    render(
      <MemoryRouter>
        <MainLayout />
      </MemoryRouter>
    );

    // Technician should see: Dashboard, Kanban
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Kanban')).toBeInTheDocument();

    // Should NOT see: Components, Workflows, Orders
    expect(screen.queryByText('Components')).not.toBeInTheDocument();
    expect(screen.queryByText('Workflows')).not.toBeInTheDocument();
    expect(screen.queryByText('Orders')).not.toBeInTheDocument();
  });

  it('should show appropriate menus for Engineer role', () => {
    const { setAuth } = useAuthStore.getState();
    setAuth(createMockUser('Engineer'), 'token');

    render(
      <MemoryRouter>
        <MainLayout />
      </MemoryRouter>
    );

    // Engineer should see: Dashboard, Kanban, Components, Workflows
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Kanban')).toBeInTheDocument();
    expect(screen.getByText('Components')).toBeInTheDocument();
    expect(screen.getByText('Workflows')).toBeInTheDocument();

    // Should NOT see: Orders
    expect(screen.queryByText('Orders')).not.toBeInTheDocument();
  });

  it('should show only Dashboard and Orders for OrderManagement role', () => {
    const { setAuth } = useAuthStore.getState();
    setAuth(createMockUser('OrderManagement'), 'token');

    render(
      <MemoryRouter>
        <MainLayout />
      </MemoryRouter>
    );

    // OrderManagement should see: Dashboard, Orders
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Orders')).toBeInTheDocument();

    // Should NOT see: Kanban, Components, Workflows
    expect(screen.queryByText('Kanban')).not.toBeInTheDocument();
    expect(screen.queryByText('Components')).not.toBeInTheDocument();
    expect(screen.queryByText('Workflows')).not.toBeInTheDocument();
  });

  it('should show all menus for Admin role', () => {
    const { setAuth } = useAuthStore.getState();
    setAuth(createMockUser('Admin'), 'token');

    render(
      <MemoryRouter>
        <MainLayout />
      </MemoryRouter>
    );

    // Admin should see everything
    expect(screen.getByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Kanban')).toBeInTheDocument();
    expect(screen.getByText('Components')).toBeInTheDocument();
    expect(screen.getByText('Workflows')).toBeInTheDocument();
    expect(screen.getByText('Orders')).toBeInTheDocument();
  });
});
