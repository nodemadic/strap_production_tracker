import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthGuard } from '@/routes/guards/AuthGuard';
import { useAuthStore } from '@/stores/authStore';
import type { AuthenticatedUser } from '@shared/types';

const TestComponent = () => <div>Protected Content</div>;
const LoginComponent = () => <div>Login Page</div>;

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('AuthGuard', () => {
  beforeEach(() => {
    // Reset store before each test
    const { logout } = useAuthStore.getState();
    logout();
  });

  it('should redirect to login when not authenticated', () => {
    render(
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route path="/login" element={<LoginComponent />} />
          <Route element={<AuthGuard />}>
            <Route path="/protected" element={<TestComponent />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('should allow access when authenticated', () => {
    const mockUser: AuthenticatedUser = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      role: 'Engineer',
      lastLoginAt: null,
    };

    const { setAuth } = useAuthStore.getState();
    setAuth(mockUser, 'token');

    render(
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route path="/login" element={<LoginComponent />} />
          <Route element={<AuthGuard />}>
            <Route path="/protected" element={<TestComponent />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Protected Content')).toBeInTheDocument();
    expect(screen.queryByText('Login Page')).not.toBeInTheDocument();
  });

  it('should redirect when user role is not authorized', () => {
    const mockUser: AuthenticatedUser = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      role: 'Technician',
      lastLoginAt: null,
    };

    const { setAuth } = useAuthStore.getState();
    setAuth(mockUser, 'token');

    const UnauthorizedComponent = () => <div>Unauthorized</div>;

    render(
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route path="/unauthorized" element={<UnauthorizedComponent />} />
          <Route element={<AuthGuard requiredRole={['Engineer', 'Admin']} />}>
            <Route path="/protected" element={<TestComponent />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Unauthorized')).toBeInTheDocument();
    expect(screen.queryByText('Protected Content')).not.toBeInTheDocument();
  });

  it('should allow access when user has required role', () => {
    const mockUser: AuthenticatedUser = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      role: 'Admin',
      lastLoginAt: null,
    };

    const { setAuth } = useAuthStore.getState();
    setAuth(mockUser, 'token');

    render(
      <MemoryRouter initialEntries={['/protected']}>
        <Routes>
          <Route element={<AuthGuard requiredRole={['Engineer', 'Admin']} />}>
            <Route path="/protected" element={<TestComponent />} />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Protected Content')).toBeInTheDocument();
  });
});
