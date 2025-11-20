/**
 * Shared authentication types used across frontend and backend
 */
import type { UserRole } from './user';
export interface JWTPayload {
    userId: string;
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
    email: string;
    password: string;
}
export interface RefreshTokenRequest {
    refreshToken: string;
}
//# sourceMappingURL=auth.d.ts.map