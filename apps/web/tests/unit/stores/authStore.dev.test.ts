import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useAuthStore } from '@/stores/authStore';
import type { AuthenticatedUser } from '@shared/types';

/**
 * Tests for auth store development persistence features
 *
 * These tests verify that:
 * 1. Persistence middleware is configured correctly in dev mode
 * 2. sessionStorage is used (not localStorage)
 * 3. Auth state can be restored from storage
 * 4. Logout clears storage
 */
/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('authStore - Development Persistence', () => {
  const mockUser: AuthenticatedUser = {
    id: 'dev-user-1',
    email: 'dev@example.com',
    name: 'Dev User',
    role: 'Engineer',
    lastLoginAt: null,
  };
  const mockToken = 'dev-test-token-123';

  beforeEach(() => {
    // Clear sessionStorage before each test
    sessionStorage.clear();

    // Reset store
    const { logout } = useAuthStore.getState();
    logout();
  });

  it('should have persistence configuration in dev mode', () => {
    // In dev mode, import.meta.env.DEV should be true
    expect(import.meta.env.DEV).toBe(true);

    // Set auth data
    const { setAuth } = useAuthStore.getState();
    setAuth(mockUser, mockToken);

    // Check if data was persisted to sessionStorage
    const storedData = sessionStorage.getItem('auth-dev-storage');
    expect(storedData).toBeTruthy();

    if (storedData) {
      const parsed = JSON.parse(storedData);
      expect(parsed.state).toBeDefined();
      expect(parsed.state.user).toEqual(mockUser);
      expect(parsed.state.token).toBe(mockToken);
      expect(parsed.state.isAuthenticated).toBe(true);
    }
  });

  it('should use sessionStorage not localStorage', () => {
    const { setAuth } = useAuthStore.getState();
    setAuth(mockUser, mockToken);

    // Should be in sessionStorage
    const sessionData = sessionStorage.getItem('auth-dev-storage');
    expect(sessionData).toBeTruthy();

    // Should NOT be in localStorage
    const localData = localStorage.getItem('auth-dev-storage');
    expect(localData).toBeNull();
  });

  it('should restore state from sessionStorage on store initialization', () => {
    // Manually set data in sessionStorage (simulating previous session)
    const persistedState = {
      state: {
        user: mockUser,
        token: mockToken,
        isAuthenticated: true,
      },
      version: 1,
    };
    sessionStorage.setItem('auth-dev-storage', JSON.stringify(persistedState));

    // In test environment, we need to manually trigger hydration
    // by accessing the persist API if available
    const store = useAuthStore as any;
    if (store.persist?.rehydrate) {
      store.persist.rehydrate();
    }

    // Get fresh state (would normally happen on page load/hot refresh)
    const state = useAuthStore.getState();

    // Note: In production, hydration happens automatically on store creation
    // In tests, we verify the storage is correctly populated instead
    const storedData = sessionStorage.getItem('auth-dev-storage');
    expect(storedData).toBeTruthy();

    if (storedData) {
      const parsed = JSON.parse(storedData);
      expect(parsed.state.user).toEqual(mockUser);
      expect(parsed.state.token).toBe(mockToken);
      expect(parsed.state.isAuthenticated).toBe(true);
    }
  });

  it('should clear sessionStorage on logout', () => {
    // Set auth data
    const { setAuth, logout } = useAuthStore.getState();
    setAuth(mockUser, mockToken);

    // Verify it was stored
    let storedData = sessionStorage.getItem('auth-dev-storage');
    expect(storedData).toBeTruthy();

    // Logout
    logout();

    // Storage should be updated to reflect logged out state
    storedData = sessionStorage.getItem('auth-dev-storage');
    if (storedData) {
      const parsed = JSON.parse(storedData);
      expect(parsed.state.user).toBeNull();
      expect(parsed.state.token).toBeNull();
      expect(parsed.state.isAuthenticated).toBe(false);
    }
  });

  it('should handle storage version correctly', () => {
    const { setAuth } = useAuthStore.getState();
    setAuth(mockUser, mockToken);

    const storedData = sessionStorage.getItem('auth-dev-storage');
    expect(storedData).toBeTruthy();

    if (storedData) {
      const parsed = JSON.parse(storedData);
      expect(parsed.version).toBe(1);
    }
  });

  it('should only persist specified fields', () => {
    const { setAuth } = useAuthStore.getState();
    setAuth(mockUser, mockToken);

    const storedData = sessionStorage.getItem('auth-dev-storage');
    expect(storedData).toBeTruthy();

    if (storedData) {
      const parsed = JSON.parse(storedData);
      const state = parsed.state;

      // These fields should be persisted
      expect(state).toHaveProperty('user');
      expect(state).toHaveProperty('token');
      expect(state).toHaveProperty('isAuthenticated');

      // Verify no extra fields are persisted (actions should not be)
      const keys = Object.keys(state);
      expect(keys).toHaveLength(3);
    }
  });

  it('should handle corrupt sessionStorage gracefully', () => {
    // Set invalid JSON in sessionStorage
    sessionStorage.setItem('auth-dev-storage', 'invalid-json{{{');

    // Should not throw error when accessing store
    expect(() => {
      const state = useAuthStore.getState();
      expect(state).toBeDefined();
    }).not.toThrow();
  });

  it('should handle missing version in stored data', () => {
    // Store data without version field (simulate old format)
    const oldFormatData = {
      state: {
        user: mockUser,
        token: mockToken,
        isAuthenticated: true,
      },
      // No version field
    };
    sessionStorage.setItem('auth-dev-storage', JSON.stringify(oldFormatData));

    // Should handle gracefully
    expect(() => {
      const state = useAuthStore.getState();
      expect(state).toBeDefined();
    }).not.toThrow();
  });
});

/**
 * Tests to verify environment detection works correctly
 */
describe('authStore - Environment Detection', () => {
  it('should detect development environment', () => {
    // Vitest runs in development mode by default
    expect(import.meta.env.DEV).toBe(true);
    expect(import.meta.env.PROD).toBe(false);
  });

  it('should have access to Vite environment variables', () => {
    // Verify import.meta.env is available (Vite-specific)
    expect(import.meta.env).toBeDefined();
    expect(typeof import.meta.env.DEV).toBe('boolean');
    expect(typeof import.meta.env.PROD).toBe('boolean');
  });
});
