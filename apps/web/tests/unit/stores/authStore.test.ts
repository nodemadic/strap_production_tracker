import { describe, it, expect, beforeEach } from 'vitest';
import { useAuthStore } from '@/stores/authStore';
import type { AuthenticatedUser } from '@shared/types';

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('authStore', () => {
  beforeEach(() => {
    // Reset store before each test
    const { logout } = useAuthStore.getState();
    logout();
  });

  it('should initialize with default state', () => {
    const state = useAuthStore.getState();

    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.isAuthenticated).toBe(false);
  });

  it('should set auth data when setAuth is called', () => {
    const mockUser: AuthenticatedUser = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      role: 'Engineer',
      lastLoginAt: null,
    };
    const mockToken = 'test-token-123';

    const { setAuth } = useAuthStore.getState();
    setAuth(mockUser, mockToken);

    const state = useAuthStore.getState();
    expect(state.user).toEqual(mockUser);
    expect(state.token).toBe(mockToken);
    expect(state.isAuthenticated).toBe(true);
  });

  it('should clear auth data when logout is called', () => {
    // First set auth
    const mockUser: AuthenticatedUser = {
      id: '1',
      email: 'test@example.com',
      name: 'Test User',
      role: 'Admin',
      lastLoginAt: null,
    };
    const { setAuth, logout } = useAuthStore.getState();
    setAuth(mockUser, 'token');

    // Then logout
    logout();

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.isAuthenticated).toBe(false);
  });

  it('should update token when setToken is called', () => {
    const newToken = 'new-token-456';

    const { setToken } = useAuthStore.getState();
    setToken(newToken);

    const state = useAuthStore.getState();
    expect(state.token).toBe(newToken);
  });
});
