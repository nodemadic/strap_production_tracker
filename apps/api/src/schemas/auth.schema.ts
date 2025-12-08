/**
 * Zod validation schemas for authentication endpoints
 *
 * Uses `username` to match Cognito authentication flow.
 * In production, Cognito handles validation; MockAuth accepts any credentials.
 */

import { z } from 'zod';

export const loginSchema = z.object({
  // Username - matches Cognito authentication (not email)
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
