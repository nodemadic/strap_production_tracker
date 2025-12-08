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
import { v4 as uuidv4 } from 'uuid';

export class MockAuthProvider implements AuthProvider {
  /**
   * Authenticate user - accepts ANY credentials
   * Simulates successful Cognito authentication
   */
  async authenticate(credentials: { username: string; password: string }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    const { username } = credentials;

    logger.warn(`MockAuthProvider: Accepting login for "${username}" (NO VALIDATION - development only)`);

    // Generate a consistent mock user ID based on username
    // This ensures the same username gets the same user ID across sessions
    const mockUserId = uuidv4();

    // Generate a JWT token using the local secret (mimics Cognito token structure)
    const token = jwt.sign(
      {
        userId: mockUserId,
        username: username,
        email: `${username}@mock.local`, // Mock email for compatibility
        role: 'Admin',
        // Cognito-like claims
        sub: mockUserId,
        'cognito:username': username,
      },
      config.jwtSecret,
      { expiresIn: '24h' }
    );

    const refreshToken = jwt.sign(
      {
        userId: mockUserId,
        username: username,
        email: `${username}@mock.local`,
        role: 'Admin',
        type: 'refresh',
      },
      config.jwtSecret,
      { expiresIn: '7d' }
    );

    return {
      user: {
        id: mockUserId,
        username: username,
        email: `${username}@mock.local`,
        name: username, // Use username as display name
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
