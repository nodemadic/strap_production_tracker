/**
 * AWS Cognito Authentication Provider
 *
 * Implements authentication via AWS Cognito User Pools using:
 * - USER_PASSWORD_AUTH flow for initial authentication
 * - REFRESH_TOKEN_AUTH flow for token refresh
 * - JWKS verification for token validation
 *
 * Story 6.5: Serverless Infrastructure Migration
 */

import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  NotAuthorizedException,
  UserNotFoundException,
  UserNotConfirmedException,
  PasswordResetRequiredException,
  InvalidParameterException,
} from '@aws-sdk/client-cognito-identity-provider';
import jwksClient, { JwksClient } from 'jwks-rsa';
import jwt, { JwtHeader, SigningKeyCallback } from 'jsonwebtoken';
import { AuthProvider } from './AuthProvider';
import type { JWTPayload, AuthenticatedUser, UserRole } from '@strap-tracker/shared/src/types';
import { UnauthorizedError, ValidationError } from '../../utils/errors';
import { config } from '../../utils/config';
import { logger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

/**
 * Cognito ID token claims structure
 */
interface CognitoIdTokenClaims {
  sub: string;
  email: string;
  name?: string;
  'custom:role'?: string;
  email_verified?: boolean;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
  token_use: 'id';
}

/**
 * Cognito Access token claims structure
 */
interface CognitoAccessTokenClaims {
  sub: string;
  client_id: string;
  token_use: 'access';
  scope?: string;
  username?: string;
  iat: number;
  exp: number;
  iss: string;
}

export class CognitoAuthProvider implements AuthProvider {
  private readonly cognitoClient: CognitoIdentityProviderClient;
  private readonly jwksClient: JwksClient;
  private readonly userPoolId: string;
  private readonly clientId: string;
  private readonly region: string;
  private readonly issuer: string;

  constructor() {
    this.region = config.cognitoRegion;
    this.userPoolId = config.cognitoUserPoolId;
    this.clientId = config.cognitoClientId;
    this.issuer = `https://cognito-idp.${this.region}.amazonaws.com/${this.userPoolId}`;

    // Initialize Cognito client
    this.cognitoClient = new CognitoIdentityProviderClient({
      region: this.region,
    });

    // Initialize JWKS client with caching
    this.jwksClient = jwksClient({
      jwksUri: `${this.issuer}/.well-known/jwks.json`,
      cache: true,
      cacheMaxAge: 600000, // 10 minutes
      rateLimit: true,
      jwksRequestsPerMinute: 10,
    });

    logger.info('CognitoAuthProvider initialized', {
      region: this.region,
      userPoolId: this.userPoolId,
    });
  }

  /**
   * Authenticate user with username and password via Cognito USER_PASSWORD_AUTH flow
   */
  async authenticate(credentials: { username: string; password: string }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    const { username, password } = credentials;

    try {
      const command = new InitiateAuthCommand({
        AuthFlow: 'USER_PASSWORD_AUTH',
        ClientId: this.clientId,
        AuthParameters: {
          USERNAME: username,
          PASSWORD: password,
        },
      });

      const response = await this.cognitoClient.send(command);

      if (!response.AuthenticationResult) {
        throw new UnauthorizedError('Authentication failed - no result returned');
      }

      const { IdToken, AccessToken, RefreshToken } = response.AuthenticationResult;

      if (!IdToken || !AccessToken || !RefreshToken) {
        throw new UnauthorizedError('Authentication failed - missing tokens');
      }

      // Decode ID token to get user claims (no verification needed - we just got it from Cognito)
      const idTokenClaims = jwt.decode(IdToken) as CognitoIdTokenClaims;

      if (!idTokenClaims) {
        throw new UnauthorizedError('Failed to decode ID token');
      }

      // Get role from Cognito custom attribute, default to Admin
      const role = this.mapCognitoRole(idTokenClaims['custom:role']);

      logger.info(`User "${username}" authenticated successfully via Cognito`);

      // Return user info from Cognito claims - no database sync needed
      return {
        user: {
          id: idTokenClaims.sub,
          username: username,
          email: idTokenClaims.email,
          name: idTokenClaims.name || username,
          role: role,
        },
        token: AccessToken,
        refreshToken: RefreshToken,
      };
    } catch (error) {
      this.handleCognitoError(error, username);
      throw error; // Re-throw if not handled
    }
  }

  /**
   * Verify Cognito access token using JWKS
   */
  async verify(token: string): Promise<JWTPayload> {
    return new Promise((resolve, reject) => {
      jwt.verify(
        token,
        (header: JwtHeader, callback: SigningKeyCallback) => {
          this.jwksClient.getSigningKey(header.kid, (err, key) => {
            if (err) {
              callback(err);
              return;
            }
            const signingKey = key?.getPublicKey();
            callback(null, signingKey);
          });
        },
        {
          issuer: this.issuer,
          algorithms: ['RS256'],
        },
        async (err, decoded) => {
          if (err) {
            if (err.name === 'TokenExpiredError') {
              reject(new UnauthorizedError('Token has expired'));
            } else if (err.name === 'JsonWebTokenError') {
              reject(new UnauthorizedError('Invalid token'));
            } else {
              reject(new UnauthorizedError('Token verification failed'));
            }
            return;
          }

          const claims = decoded as CognitoAccessTokenClaims;

          // Verify token_use is 'access'
          if (claims.token_use !== 'access') {
            reject(new UnauthorizedError('Invalid token type'));
            return;
          }

          // Use Cognito token claims directly - no database lookup required
          // This avoids SQLite sync issues in serverless environment
          const username = claims.username || '';

          logger.info('Verified Cognito access token', {
            cognitoSub: claims.sub,
            username: username,
          });

          // Return JWT payload using Cognito claims
          // The sub (subject) is the unique Cognito user ID
          // Username is included for audit fields (createdBy, updatedBy)
          // Role defaults to Admin if not set in Cognito custom attributes
          resolve({
            userId: claims.sub,
            username: username, // Cognito username for audit fields
            email: username, // Cognito username (could be email or username)
            role: 'Admin' as UserRole, // Default role - can be enhanced with custom:role attribute
            iat: claims.iat,
            exp: claims.exp,
          });
        }
      );
    });
  }

  /**
   * Refresh tokens using Cognito REFRESH_TOKEN_AUTH flow
   */
  async refresh(refreshToken: string): Promise<{ token: string; refreshToken: string }> {
    try {
      const command = new InitiateAuthCommand({
        AuthFlow: 'REFRESH_TOKEN_AUTH',
        ClientId: this.clientId,
        AuthParameters: {
          REFRESH_TOKEN: refreshToken,
        },
      });

      const response = await this.cognitoClient.send(command);

      if (!response.AuthenticationResult) {
        throw new UnauthorizedError('Token refresh failed - no result returned');
      }

      const { AccessToken, IdToken } = response.AuthenticationResult;

      if (!AccessToken) {
        throw new UnauthorizedError('Token refresh failed - missing access token');
      }

      // Cognito may not return a new refresh token (it reuses the existing one)
      // In that case, return the original refresh token
      const newRefreshToken = response.AuthenticationResult.RefreshToken || refreshToken;

      // If we got a new ID token, sync user data
      if (IdToken) {
        const idTokenClaims = jwt.decode(IdToken) as CognitoIdTokenClaims;
        if (idTokenClaims) {
          await this.syncUserFromCognito(idTokenClaims);
        }
      }

      logger.info('Tokens refreshed successfully via Cognito');

      return {
        token: AccessToken,
        refreshToken: newRefreshToken,
      };
    } catch (error) {
      this.handleCognitoError(error);
      throw error;
    }
  }

  /**
   * Sync user from Cognito to local database
   * Creates new user on first login, updates lastLoginAt on subsequent logins
   * Uses email as the unique identifier (since schema doesn't have cognitoSub)
   * Stores cognitoUsername in 'name' field for lookup during access token verification
   */
  private async syncUserFromCognito(
    idTokenClaims: CognitoIdTokenClaims,
    cognitoUsername?: string
  ): Promise<{
    id: string;
    email: string;
    name: string;
    role: UserRole;
    lastLoginAt: Date | null;
  }> {
    const email = idTokenClaims.email;
    // Use Cognito username as name (for lookup during verify), fall back to ID token name or email prefix
    const name = cognitoUsername || idTokenClaims.name || email.split('@')[0];

    // Read role from Cognito custom:role attribute, default to Admin if not set
    const cognitoRole = idTokenClaims['custom:role'];
    const role = this.mapCognitoRole(cognitoRole);

    // Find or create user by email
    let user = await prisma.user.findUnique({
      where: { email },
    });

    if (user) {
      // Update existing user's lastLoginAt, name (for verify lookup), and sync role from Cognito
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          name: name, // Update name to Cognito username for access token verification
          lastLoginAt: new Date(),
          role: role,
        },
      });
      logger.info(`Updated existing user ${email} from Cognito (name: ${name})`);
    } else {
      // Create new user (passwordHash is empty since we use Cognito for auth)
      user = await prisma.user.create({
        data: {
          email,
          name,
          passwordHash: '', // Not used with Cognito auth
          role,
          isActive: true,
          lastLoginAt: new Date(),
        },
      });
      logger.info(`Created new user ${email} from Cognito`);
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as UserRole,
      lastLoginAt: user.lastLoginAt,
    };
  }

  /**
   * Map Cognito custom:role attribute to application UserRole
   */
  private mapCognitoRole(cognitoRole?: string): UserRole {
    if (!cognitoRole) {
      return 'Admin'; // Default to Admin if not set
    }

    // Map Cognito role values to application roles
    const roleMap: Record<string, UserRole> = {
      'Admin': 'Admin',
      'Engineer': 'Engineer',
      'OrderManagement': 'OrderManagement',
      'Technician': 'Technician',
    };

    return roleMap[cognitoRole] || 'Admin';
  }

  /**
   * Handle Cognito-specific errors and map to application errors
   */
  private handleCognitoError(error: unknown, username?: string): never {
    if (error instanceof NotAuthorizedException) {
      logger.warn(`Failed login attempt${username ? ` for user: ${username}` : ''} - invalid credentials`);
      throw new UnauthorizedError('Invalid username or password');
    }

    if (error instanceof UserNotFoundException) {
      logger.warn(`Failed login attempt${username ? ` for user: ${username}` : ''} - user not found`);
      throw new UnauthorizedError('Invalid username or password');
    }

    if (error instanceof UserNotConfirmedException) {
      logger.warn(`Login attempt for unconfirmed user${username ? `: ${username}` : ''}`);
      throw new UnauthorizedError('User account not confirmed');
    }

    if (error instanceof PasswordResetRequiredException) {
      logger.warn(`Password reset required${username ? ` for user: ${username}` : ''}`);
      throw new UnauthorizedError('Password reset required');
    }

    if (error instanceof InvalidParameterException) {
      logger.warn('Invalid parameter in Cognito request', { error });
      throw new ValidationError('Invalid authentication parameters');
    }

    // Re-throw unknown errors
    logger.error('Cognito authentication error', { error });
    throw error;
  }
}
