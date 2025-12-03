/**
 * Local JWT Authentication Provider
 *
 * DEPRECATED: Story 6.0.2 - Local authentication has been replaced by AWS Cognito.
 * The passwordHash field has been removed from the User model.
 * This provider is retained for backwards compatibility but will throw an error if used.
 *
 * To restore local authentication:
 * 1. Add passwordHash field back to User model in schema.prisma
 * 2. Run prisma migrate
 * 3. Restore the original implementation
 */

import jwt from 'jsonwebtoken';
import { AuthProvider } from './AuthProvider';
import type { JWTPayload, AuthenticatedUser } from '@strap-tracker/shared/src/types';
import { UnauthorizedError } from '../../utils/errors';
import { config } from '../../utils/config';
import { logger } from '../../utils/logger';

export class LocalAuthProvider implements AuthProvider {
  private readonly jwtSecret: string;

  constructor() {
    this.jwtSecret = config.jwtSecret;
    logger.warn(
      'LocalAuthProvider is deprecated. ' +
        'Please use CognitoAuthProvider (AUTH_PROVIDER=cognito) instead. ' +
        'Story 6.0.2 removed passwordHash from the User model.'
    );
  }

  /**
   * Authenticate user with email and password
   * @deprecated Local auth is deprecated - use Cognito
   */
  async authenticate(_credentials: { email: string; password: string }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    throw new UnauthorizedError(
      'Local authentication is no longer supported. ' +
        'Please configure AUTH_PROVIDER=cognito and use AWS Cognito for authentication.'
    );
  }

  /**
   * Verify JWT access token
   * Still functional for verifying locally-signed tokens
   */
  async verify(token: string): Promise<JWTPayload> {
    try {
      const decoded = jwt.verify(token, this.jwtSecret) as JWTPayload;
      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('Token has expired');
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new UnauthorizedError('Invalid token');
      }
      throw error;
    }
  }

  /**
   * Refresh access token using refresh token
   * @deprecated Local auth is deprecated - use Cognito
   */
  async refresh(_refreshToken: string): Promise<{ token: string; refreshToken: string }> {
    throw new UnauthorizedError(
      'Local authentication is no longer supported. ' +
        'Please configure AUTH_PROVIDER=cognito and use AWS Cognito for authentication.'
    );
  }
}
