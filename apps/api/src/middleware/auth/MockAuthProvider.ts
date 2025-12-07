/**
 * Mock Auth Provider
 *
 * Temporary authentication provider for local development when Cognito credentials
 * are not available. This should NEVER be used in production.
 *
 * Allows login with any username/password and issues JWT tokens using the local
 * JWT_SECRET from environment variables.
 */

import { AuthProvider } from './AuthProvider';
import type { JWTPayload, AuthenticatedUser } from '@strap-tracker/shared/src/types';
import { logger } from '../../utils/logger';
import jwt from 'jsonwebtoken';
import { config } from '../../utils/config';

export class MockAuthProvider implements AuthProvider {
  /**
   * Mock authentication - accepts any username/password
   * Issues a JWT token for the provided email
   */
  async authenticate(credentials: { email: string; password: string }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    const { email } = credentials;

    logger.warn(`MockAuthProvider: Allowing login for ${email} (development only)`);

    const userId = email; // Use email as ID for simplicity

    // Generate a JWT token using the local secret
    const token = jwt.sign(
      {
        userId,
        email,
        role: 'Admin', // Default to Admin for local dev
      },
      config.jwtSecret,
      { expiresIn: '24h' }
    );

    const refreshToken = jwt.sign(
      {
        userId,
        email,
        role: 'Admin',
        type: 'refresh',
      },
      config.jwtSecret,
      { expiresIn: '7d' }
    );

    return {
      user: {
        id: userId,
        email,
        name: email.split('@')[0],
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
        userId: (decoded.userId as string) || (decoded.email as string),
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

      logger.warn(`MockAuthProvider: Refreshing token for ${decoded.email} (development only)`);

      const newToken = jwt.sign(
        {
          userId: (decoded.userId as string) || (decoded.email as string),
          email: decoded.email,
          role: (decoded.role as string) || 'Admin',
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
