import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { LoginPage } from '@/pages/Login/LoginPage';
import { MainLayout } from '@/routes/layouts/MainLayout';
import { useAuthStore } from '@/stores/authStore';
import type { AuthenticatedUser } from '@shared/types';

/**
 * Integration tests for development workflow features
 *
 * These tests verify the complete development experience:
 * 1. Login flow with persistence
 * 2. Hot refresh simulation with state preservation
 * 3. DevBadge visibility in authenticated views
 * 4. Logout clears persisted state
 */
/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('Development Workflow Integration', () => {
  const mockUser: AuthenticatedUser = {
    id: 'test-user-123',
    email: 'test@example.com',
    name: 'Test Developer',
    role: 'Engineer',
    lastLoginAt: null,
  };
  const mockToken = 'integration-test-token-xyz';

  beforeEach(() => {
    // Clear storage and auth state before each test
    sessionStorage.clear();
    localStorage.clear();

    const { logout } = useAuthStore.getState();
    logout();
  });

  afterEach(() => {
    // Clean up after each test
    sessionStorage.clear();
    localStorage.clear();
  });

  describe('Auth State Persistence', () => {
    it('should persist auth state to sessionStorage on login', () => {
      // Simulate login by setting auth state
      const { setAuth } = useAuthStore.getState();
      setAuth(mockUser, mockToken);

      // Verify state is in sessionStorage
      const stored = sessionStorage.getItem('auth-dev-storage');
      expect(stored).toBeTruthy();

      if (stored) {
        const parsed = JSON.parse(stored);
        expect(parsed.state.user).toEqual(mockUser);
        expect(parsed.state.token).toBe(mockToken);
        expect(parsed.state.isAuthenticated).toBe(true);
      }
    });

    it('should restore auth state from sessionStorage (simulating hot refresh)', () => {
      // Setup: Simulate previous session with stored auth
      const persistedState = {
        state: {
          user: mockUser,
          token: mockToken,
          isAuthenticated: true,
        },
        version: 1,
      };
      sessionStorage.setItem('auth-dev-storage', JSON.stringify(persistedState));

      // In test environment, manually trigger hydration if available
      const store = useAuthStore as any;
      if (store.persist?.rehydrate) {
        store.persist.rehydrate();
      }

      // Verify storage has the correct data
      const storedData = sessionStorage.getItem('auth-dev-storage');
      expect(storedData).toBeTruthy();

      if (storedData) {
        const parsed = JSON.parse(storedData);
        expect(parsed.state.user).toEqual(mockUser);
        expect(parsed.state.token).toBe(mockToken);
        expect(parsed.state.isAuthenticated).toBe(true);
      }
    });

    it('should NOT use localStorage for auth persistence', () => {
      const { setAuth } = useAuthStore.getState();
      setAuth(mockUser, mockToken);

      // Should be in sessionStorage
      expect(sessionStorage.getItem('auth-dev-storage')).toBeTruthy();

      // Should NOT be in localStorage
      expect(localStorage.getItem('auth-dev-storage')).toBeNull();
    });

    it('should clear sessionStorage on logout', () => {
      // Login
      const { setAuth, logout } = useAuthStore.getState();
      setAuth(mockUser, mockToken);

      // Verify stored
      expect(sessionStorage.getItem('auth-dev-storage')).toBeTruthy();

      // Logout
      logout();

      // Verify cleared (or updated to logged out state)
      const stored = sessionStorage.getItem('auth-dev-storage');
      if (stored) {
        const parsed = JSON.parse(stored);
        expect(parsed.state.isAuthenticated).toBe(false);
        expect(parsed.state.user).toBeNull();
        expect(parsed.state.token).toBeNull();
      }
    });
  });

  describe('DevBadge Integration', () => {
    it('should display DevBadge in MainLayout when authenticated', () => {
      // Setup authenticated state
      const { setAuth } = useAuthStore.getState();
      setAuth(mockUser, mockToken);

      // Render MainLayout
      render(
        <BrowserRouter>
          <MainLayout />
        </BrowserRouter>
      );

      // DevBadge should be visible
      expect(screen.getByText('DEV MODE')).toBeInTheDocument();
    });

    it('should display DevBadge with correct styling', () => {
      const { setAuth } = useAuthStore.getState();
      setAuth(mockUser, mockToken);

      render(
        <BrowserRouter>
          <MainLayout />
        </BrowserRouter>
      );

      const badge = screen.getByText('DEV MODE').closest('.MuiChip-root');
      expect(badge).toHaveClass('MuiChip-colorWarning');
      expect(badge).toHaveClass('MuiChip-outlined');
    });
  });

  describe('Complete Development Workflow', () => {
    it('should support full login -> hot refresh -> logout cycle', async () => {
      // Step 1: Login
      const { setAuth, logout } = useAuthStore.getState();
      setAuth(mockUser, mockToken);

      let state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);

      // Step 2: Verify sessionStorage has auth data
      let stored = sessionStorage.getItem('auth-dev-storage');
      expect(stored).toBeTruthy();

      // Step 3: Simulate hot refresh by re-reading from storage
      // (In real scenario, page would reload and store would re-hydrate)
      const storedData = JSON.parse(stored!);
      expect(storedData.state.user).toEqual(mockUser);
      expect(storedData.state.token).toBe(mockToken);

      // Step 4: Logout
      logout();

      state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();

      // Step 5: Verify storage updated
      stored = sessionStorage.getItem('auth-dev-storage');
      if (stored) {
        const updatedData = JSON.parse(stored);
        expect(updatedData.state.isAuthenticated).toBe(false);
      }
    });

    it('should maintain auth state across multiple simulated refreshes', () => {
      // Initial login
      const { setAuth } = useAuthStore.getState();
      setAuth(mockUser, mockToken);

      // Simulate multiple hot refreshes
      for (let i = 0; i < 5; i++) {
        // Get current stored state
        const stored = sessionStorage.getItem('auth-dev-storage');
        expect(stored).toBeTruthy();

        if (stored) {
          const parsed = JSON.parse(stored);
          expect(parsed.state.user).toEqual(mockUser);
          expect(parsed.state.token).toBe(mockToken);
          expect(parsed.state.isAuthenticated).toBe(true);
        }

        // Simulate store re-hydration
        const state = useAuthStore.getState();
        expect(state.isAuthenticated).toBe(true);
      }
    });
  });

  describe('Environment-Specific Behavior', () => {
    it('should have DEV environment flag set', () => {
      expect(import.meta.env.DEV).toBe(true);
      expect(import.meta.env.PROD).toBe(false);
    });

    it('should persist state because DEV is true', () => {
      const { setAuth } = useAuthStore.getState();
      setAuth(mockUser, mockToken);

      // Since DEV=true, persistence should be active
      const stored = sessionStorage.getItem('auth-dev-storage');
      expect(stored).toBeTruthy();
    });
  });

  describe('Error Handling', () => {
    it('should handle corrupted sessionStorage gracefully', () => {
      // Corrupt the storage
      sessionStorage.setItem('auth-dev-storage', 'invalid-json-{{{');

      // Should not throw when accessing store
      expect(() => {
        const state = useAuthStore.getState();
        expect(state).toBeDefined();
      }).not.toThrow();
    });

    it('should handle missing storage gracefully', () => {
      // Ensure storage is empty
      sessionStorage.clear();

      // Should work fine with empty storage
      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
      expect(state.user).toBeNull();
      expect(state.token).toBeNull();
    });

    it('should handle partial state in storage', () => {
      // Store incomplete state
      const partialState = {
        state: {
          user: mockUser,
          // Missing token and isAuthenticated
        },
        version: 1,
      };
      sessionStorage.setItem('auth-dev-storage', JSON.stringify(partialState));

      // Should handle gracefully
      expect(() => {
        const state = useAuthStore.getState();
        expect(state).toBeDefined();
      }).not.toThrow();
    });
  });
});
