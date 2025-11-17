import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AuthenticatedUser } from '@shared/types';

interface AuthState {
  user: AuthenticatedUser | null;
  token: string | null;
  isAuthenticated: boolean;

  // Actions
  setAuth: (user: AuthenticatedUser, token: string) => void;
  logout: () => void;
  setToken: (token: string) => void;
}

/**
 * Authentication store using Zustand
 *
 * Production: Stores access token in memory only (not localStorage) per security requirements
 * Development: Uses sessionStorage persistence to survive hot refresh for better DX
 *
 * The persist middleware is conditionally applied only in development mode using
 * import.meta.env.DEV. Production builds exclude persistence entirely.
 */
const authStoreImplementation = (set: any): AuthState => ({
  user: null,
  token: null,
  isAuthenticated: false,

  setAuth: (user, token) => {
    set({
      user,
      token,
      isAuthenticated: true,
    });
  },

  logout: () => {
    set({
      user: null,
      token: null,
      isAuthenticated: false,
    });
  },

  setToken: (token) => {
    set({ token });
  },
});

export const useAuthStore = create<AuthState>()(
  import.meta.env.DEV
    ? persist(authStoreImplementation, {
        name: 'auth-dev-storage',
        storage: createJSONStorage(() => sessionStorage),
        version: 1,
        // Only persist auth-related fields
        partialize: (state) => ({
          user: state.user,
          token: state.token,
          isAuthenticated: state.isAuthenticated,
        }),
      })
    : authStoreImplementation
);
