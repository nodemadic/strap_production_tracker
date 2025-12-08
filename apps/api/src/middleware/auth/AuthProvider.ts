/**
 * AuthProvider Interface
 *
 * This interface defines the contract for all authentication providers.
 * It abstracts authentication logic to support multiple auth strategies
 * (local JWT, SSO, SAML, OAuth2, company-specific systems, etc.)
 *
 * Providers must implement three core methods:
 * - authenticate: Verify credentials and issue tokens
 * - verify: Validate and decode tokens
 * - refresh: Exchange refresh tokens for new access tokens
 */

import type { JWTPayload, AuthenticatedUser } from '@strap-tracker/shared/src/types';

export interface AuthProvider {
  /**
   * Authenticate user with provided credentials
   *
   * @param credentials - Authentication credentials (structure varies by provider)
   *                      Local/Cognito: { username: string, password: string }
   *                      SSO: { ssoToken: string }
   * @returns User object and JWT access token
   * @throws UnauthorizedError if credentials are invalid
   */
  authenticate(credentials: { username: string; password: string }): Promise<{ user: AuthenticatedUser; token: string; refreshToken: string }>;

  /**
   * Verify and decode a JWT token
   *
   * @param token - JWT access token to verify
   * @returns Decoded JWT payload containing user info
   * @throws TokenExpiredError if token has expired
   * @throws JsonWebTokenError if token is invalid
   */
  verify(token: string): Promise<JWTPayload>;

  /**
   * Refresh access token using refresh token
   *
   * @param refreshToken - Refresh token from previous authentication
   * @returns New access token and refresh token pair
   * @throws UnauthorizedError if refresh token is invalid or expired
   */
  refresh(refreshToken: string): Promise<{ token: string; refreshToken: string }>;
}
