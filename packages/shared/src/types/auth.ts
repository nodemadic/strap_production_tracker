/**
 * Shared authentication types used across frontend and backend
 *
 * Authentication uses `username` to match Cognito's authentication flow.
 * Email is optional and derived from username in mock auth mode.
 */

import type { UserRole } from './user';

export interface JWTPayload {
  userId: string;
  username?: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

export interface AuthTokens {
  token: string;
  refreshToken: string;
}

export interface AuthenticatedUser {
  id: string;
  username?: string;
  email: string;
  name: string;
  role: UserRole;
  lastLoginAt?: Date | null;
}

export interface LoginResponse {
  token: string;
  refreshToken: string;
  user: AuthenticatedUser;
}

export interface RefreshTokenResponse {
  token: string;
  refreshToken: string;
}

export interface LogoutResponse {
  success: boolean;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}
