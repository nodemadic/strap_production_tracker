import { create } from 'zustand';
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
 * Stores access token in memory only (not localStorage) per security requirements
 */
export const useAuthStore = create<AuthState>((set) => ({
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
}));
