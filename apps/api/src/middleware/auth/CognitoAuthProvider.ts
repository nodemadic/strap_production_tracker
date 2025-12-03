/**
 * AWS Cognito Authentication Provider
 *
 * Implements authentication via AWS Cognito User Pools using:
 * - USER_PASSWORD_AUTH flow for initial authentication
 * - REFRESH_TOKEN_AUTH flow for token refresh
 * - JWKS verification for token validation
 *
 * Story 6.0.2: AWS Cognito Authentication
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
   * Authenticate user with email and password via Cognito USER_PASSWORD_AUTH flow
   */
  async authenticate(credentials: { email: string; password: string }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    const { email, password } = credentials;

    try {
      const command = new InitiateAuthCommand({
        AuthFlow: 'USER_PASSWORD_AUTH',
        ClientId: this.clientId,
        AuthParameters: {
          USERNAME: email,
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

      // Sync user to local database
      const user = await this.syncUserFromCognito(idTokenClaims);

      logger.info(`User ${email} authenticated successfully via Cognito`);

      return {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role as UserRole,
          lastLoginAt: user.lastLoginAt,
        },
        token: AccessToken,
        refreshToken: RefreshToken,
      };
    } catch (error) {
      this.handleCognitoError(error, email);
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

          // Look up user by cognitoSub
          const user = await prisma.user.findFirst({
            where: {
              cognitoSub: claims.sub,
              isActive: true,
            },
          });

          if (!user) {
            reject(new UnauthorizedError('User not found or inactive'));
            return;
          }

          // Return JWT payload in application format
          resolve({
            userId: user.id,
            email: user.email,
            role: user.role as UserRole,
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
   * Creates new user on first login, updates lastLoginAt and role on subsequent logins
   */
  private async syncUserFromCognito(idTokenClaims: CognitoIdTokenClaims): Promise<{
    id: string;
    email: string;
    name: string;
    role: UserRole;
    lastLoginAt: Date | null;
  }> {
    const cognitoSub = idTokenClaims.sub;
    const email = idTokenClaims.email;
    const name = idTokenClaims.name || email.split('@')[0];

    // Read role from Cognito custom:role attribute, default to Admin if not set
    const cognitoRole = idTokenClaims['custom:role'];
    const role = this.mapCognitoRole(cognitoRole);

    // First try to find by cognitoSub
    let user = await prisma.user.findUnique({
      where: { cognitoSub },
    });

    if (user) {
      // Update existing user's lastLoginAt and sync role from Cognito
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: new Date(),
          role: role,
        },
      });
      logger.info(`Updated existing user ${email} from Cognito`);
    } else {
      // Check if user exists by email (migration case)
      const existingByEmail = await prisma.user.findUnique({
        where: { email },
      });

      if (existingByEmail) {
        // Link existing user to Cognito and update role
        user = await prisma.user.update({
          where: { id: existingByEmail.id },
          data: {
            cognitoSub,
            lastLoginAt: new Date(),
            role: role,
          },
        });
        logger.info(`Linked existing user ${email} to Cognito sub ${cognitoSub}`);
      } else {
        // Create new user
        user = await prisma.user.create({
          data: {
            email,
            name,
            cognitoSub,
            role,
            isActive: true,
            lastLoginAt: new Date(),
          },
        });
        logger.info(`Created new user ${email} from Cognito`);
      }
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
  private handleCognitoError(error: unknown, email?: string): never {
    if (error instanceof NotAuthorizedException) {
      logger.warn(`Failed login attempt${email ? ` for email: ${email}` : ''} - invalid credentials`);
      throw new UnauthorizedError('Invalid email or password');
    }

    if (error instanceof UserNotFoundException) {
      logger.warn(`Failed login attempt${email ? ` for email: ${email}` : ''} - user not found`);
      throw new UnauthorizedError('Invalid email or password');
    }

    if (error instanceof UserNotConfirmedException) {
      logger.warn(`Login attempt for unconfirmed user${email ? `: ${email}` : ''}`);
      throw new UnauthorizedError('User account not confirmed');
    }

    if (error instanceof PasswordResetRequiredException) {
      logger.warn(`Password reset required${email ? ` for user: ${email}` : ''}`);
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
