/**
 * Mock Auth Provider
 *
 * Local development authentication provider that accepts ANY credentials
 * without validation, simulating a successful Cognito login.
 *
 * This provider:
 * - Accepts any username/password combination (no validation)
 * - Issues JWT tokens using the local JWT_SECRET
 * - Returns a mock user with Admin role
 * - Should NEVER be used in production
 *
 * This mimics Cognito behavior where the API trusts the authentication
 * service and doesn't perform its own credential validation.
 */

import { AuthProvider } from './AuthProvider';
import type { JWTPayload, AuthenticatedUser } from '@strap-tracker/shared/src/types';
import { logger } from '../../utils/logger';
import jwt from 'jsonwebtoken';
import { config } from '../../utils/config';

export class MockAuthProvider implements AuthProvider {
  /**
   * Authenticate user - accepts ANY credentials
   * Simulates successful Cognito authentication
   *
   * IMPORTANT: The user.id is now the username (not UUID).
   * This simplifies audit trails - username is the primary identifier.
   */
  async authenticate(credentials: { username: string; password: string }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    const { username } = credentials;

    logger.warn(`MockAuthProvider: Accepting login for "${username}" (NO VALIDATION - development only)`);

    // Use username as the primary identifier (not UUID)
    // This simplifies audit trails and eliminates UUID-to-username mapping
    const mockEmail = `${username}@mock.local`;

    // Generate a JWT token using the local secret (mimics Cognito token structure)
    const token = jwt.sign(
      {
        userId: username, // Username as primary ID
        username: username,
        email: mockEmail,
        role: 'Admin',
        // Cognito-like claims
        sub: username,
        'cognito:username': username,
      },
      config.jwtSecret,
      { expiresIn: '24h' }
    );

    const refreshToken = jwt.sign(
      {
        userId: username,
        username: username,
        email: mockEmail,
        role: 'Admin',
        type: 'refresh',
      },
      config.jwtSecret,
      { expiresIn: '7d' }
    );

    return {
      user: {
        id: username,      // Username as primary ID
        username: username,
        email: mockEmail,
        name: username,    // Use username as display name
        role: 'Admin',
      },
      token,
      refreshToken,
    };
  }

  /**
   * Mock token verification - verifies JWT using local secret
   */
  async verify(token: string): Promise<JWTPayload> {
    try {
      const decoded = jwt.verify(token, config.jwtSecret) as Record<string, unknown>;

      return {
        userId: (decoded.userId as string) || (decoded.sub as string),
        username: (decoded.username as string) || (decoded['cognito:username'] as string),
        email: decoded.email as string,
        role: ((decoded.role as string) || 'Admin') as JWTPayload['role'],
        iat: decoded.iat as number,
        exp: decoded.exp as number,
      };
    } catch {
      throw new Error('Invalid token');
    }
  }

  /**
   * Mock token refresh - issues a new token for any refresh token
   */
  async refresh(refreshToken: string): Promise<{ token: string; refreshToken: string }> {
    try {
      const decoded = jwt.verify(refreshToken, config.jwtSecret) as Record<string, unknown>;
      const username = (decoded.username as string) || (decoded['cognito:username'] as string) || 'unknown';

      logger.warn(`MockAuthProvider: Refreshing token for "${username}" (development only)`);

      const newToken = jwt.sign(
        {
          userId: (decoded.userId as string) || (decoded.sub as string),
          username: username,
          email: decoded.email,
          role: (decoded.role as string) || 'Admin',
          sub: decoded.sub || decoded.userId,
          'cognito:username': username,
        },
        config.jwtSecret,
        { expiresIn: '24h' }
      );

      return {
        token: newToken,
        refreshToken,
      };
    } catch {
      throw new Error('Invalid refresh token');
    }
  }
}
