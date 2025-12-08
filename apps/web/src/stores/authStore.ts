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
 * Uses localStorage persistence to maintain auth state across page refreshes.
 * Token expiration is handled by the backend (401 responses) and token refresh flow.
 *
 * Development: Uses sessionStorage (cleared on browser close, survives refresh)
 * Production: Uses localStorage (persists across sessions until explicit logout)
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
  persist(authStoreImplementation, {
    name: 'auth-storage-v2',
    // Use sessionStorage - survives page refresh but clears on browser close
    // This is a good balance between UX (no logout on refresh) and security
    storage: createJSONStorage(() => sessionStorage),
    version: 1,
    // Only persist auth-related fields
    partialize: (state) => ({
      user: state.user,
      token: state.token,
      isAuthenticated: state.isAuthenticated,
    }),
  })
);
