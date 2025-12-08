import { apiClient } from './client';
import type { LoginRequest, LoginResponse } from '@shared/types';
import { useAuthStore } from '@/stores/authStore';

/**
 * Authentication service for login/logout operations
 *
 * Uses username-based authentication to match Cognito's authentication flow.
 */
export const authService = {
  /**
   * Login with username and password
   * @param username - Username (matches Cognito authentication)
   * @param password - User password
   * @returns Login response with user data and tokens
   */
  async login(username: string, password: string): Promise<LoginResponse> {
    const loginRequest: LoginRequest = { username, password };
    const response = await apiClient.post<LoginResponse>('/auth/login', loginRequest);

    // Store auth data in the auth store
    const { user, token } = response.data;
    useAuthStore.getState().setAuth(user, token);

    return response.data;
  },

  /**
   * Logout current user
   * Clears auth store and redirects to login page
   */
  logout(): void {
    const { logout } = useAuthStore.getState();
    logout();

    // Redirect to login page
    if (typeof window !== 'undefined') {
      window.location.href = '/login';
    }
  },
};
