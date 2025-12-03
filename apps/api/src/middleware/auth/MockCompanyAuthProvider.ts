/**
 * Mock Company Authentication Provider
 *
 * Simulates an external company authentication system for testing SSO migration.
 * This provider demonstrates how to integrate with external auth systems while
 * maintaining the same AuthProvider interface.
 *
 * IMPLEMENTATION NOTES FOR REAL SSO:
 * 1. Replace hardcoded credentials with actual API calls to company auth system
 * 2. Implement proper token validation with company's public keys/certificates
 * 3. Add user provisioning logic to sync external users with local database
 * 4. Implement proper error handling for network failures and auth errors
 * 5. Add caching for frequently accessed external resources
 * 6. Configure proper timeout values for external API calls
 */

import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { AuthProvider } from './AuthProvider';
import type { JWTPayload, AuthenticatedUser } from '@strap-tracker/shared/src/types';
import { UnauthorizedError } from '../../utils/errors';
import { redisClient } from '../../utils/redis';
import { config } from '../../utils/config';
import { logger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

/**
 * Mock external SSO token response
 */
interface MockSSOResponse {
  success: boolean;
  userId: string;
  email: string;
  name: string;
  role: string;
}

export class MockCompanyAuthProvider implements AuthProvider {
  private readonly jwtSecret: string;
  private readonly jwtExpiry: string;
  private readonly refreshTokenExpiry: number = 7 * 24 * 60 * 60; // 7 days in seconds

  // Hardcoded test credentials for mock SSO
  private readonly mockUsers = [
    { email: 'admin@company.com', password: 'admin123', role: 'Admin', name: 'Admin User' },
    { email: 'engineer@company.com', password: 'engineer123', role: 'Engineer', name: 'Test Engineer' },
  ];

  constructor() {
    this.jwtSecret = config.jwtSecret;
    this.jwtExpiry = config.jwtExpiry;
  }

  /**
   * Authenticate user with mock external SSO
   *
   * In a real implementation, this would:
   * 1. Make API call to company's SSO endpoint
   * 2. Validate SSO response signature/certificate
   * 3. Provision user in local database if doesn't exist
   * 4. Map external roles to internal roles
   */
  async authenticate(credentials: { email: string; password: string }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    const { email, password } = credentials;

    // MOCK: Simulate external SSO API call
    const ssoResponse = await this.mockExternalAuthAPI(email, password);

    if (!ssoResponse.success) {
      logger.warn(`Mock SSO authentication failed for email: ${email}`);
      throw new UnauthorizedError('SSO authentication failed');
    }

    // Provision or update user in local database
    const user = await this.provisionUser(ssoResponse);

    // Update last login timestamp
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Generate local JWT tokens
    const token = this.generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const refreshToken = await this.generateRefreshToken(user.id, user.email);

    logger.info(`User ${user.email} authenticated via Mock Company SSO`);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        lastLoginAt: user.lastLoginAt,
      },
      token,
      refreshToken,
    };
  }

  /**
   * Verify JWT access token (same as LocalAuthProvider)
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
   * Refresh access token (same as LocalAuthProvider)
   */
  async refresh(refreshToken: string): Promise<{ token: string; refreshToken: string }> {
    const parts = refreshToken.split(':');
    if (parts.length !== 2) {
      throw new UnauthorizedError('Invalid refresh token format');
    }

    const [userId, tokenId] = parts;
    const redisKey = `refresh_token:${userId}:${tokenId}`;

    const storedToken = await redisClient.get(redisKey);
    if (!storedToken) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const user = await prisma.user.findUnique({
      where: {
        id: userId,
        isActive: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError('User not found or inactive');
    }

    await redisClient.del(redisKey);

    const newAccessToken = this.generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const newRefreshToken = await this.generateRefreshToken(user.id, user.email);

    logger.info(`Tokens refreshed for user ${user.email} (Mock SSO)`);

    return {
      token: newAccessToken,
      refreshToken: newRefreshToken,
    };
  }

  /**
   * MOCK: Simulate external company SSO API call
   *
   * In real implementation, replace with actual HTTP request to company SSO:
   * - POST to https://sso.company.com/api/authenticate
   * - Validate SSL certificates
   * - Handle timeouts and retries
   * - Parse and validate SSO response signature
   */
  private async mockExternalAuthAPI(email: string, password: string): Promise<MockSSOResponse> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 100));

    // Check against mock credentials
    const mockUser = this.mockUsers.find(u => u.email === email && u.password === password);

    if (!mockUser) {
      return {
        success: false,
        userId: '',
        email: '',
        name: '',
        role: '',
      };
    }

    // Simulate successful SSO response
    return {
      success: true,
      userId: mockUser.email, // In real SSO, this would be external user ID
      email: mockUser.email,
      name: mockUser.name,
      role: mockUser.role,
    };
  }

  /**
   * Provision user in local database from SSO response
   *
   * This ensures we have a local record for the user even though
   * authentication happens externally.
   */
  private async provisionUser(ssoResponse: MockSSOResponse): Promise<any> {
    // Check if user already exists
    let user = await prisma.user.findUnique({
      where: { email: ssoResponse.email },
    });

    if (!user) {
      // Create new user from SSO data
      // Story 6.0.2: Using cognitoSub instead of passwordHash
      user = await prisma.user.create({
        data: {
          email: ssoResponse.email,
          name: ssoResponse.name,
          cognitoSub: `mock-sso-${ssoResponse.email}`, // Mock SSO identifier
          role: ssoResponse.role as any,
          isActive: true,
        },
      });
      logger.info(`Provisioned new user from SSO: ${user.email}`);
    } else {
      // Update existing user info from SSO
      user = await prisma.user.update({
        where: { email: ssoResponse.email },
        data: {
          name: ssoResponse.name,
          role: ssoResponse.role as any,
        },
      });
      logger.debug(`Updated existing user from SSO: ${user.email}`);
    }

    return user;
  }

  private generateAccessToken(payload: JWTPayload): string {
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiry as string | number,
      algorithm: 'HS256',
    } as jwt.SignOptions);
  }

  private async generateRefreshToken(userId: string, email: string): Promise<string> {
    const tokenId = uuidv4();
    const refreshToken = `${userId}:${tokenId}`;
    const redisKey = `refresh_token:${userId}:${tokenId}`;

    const metadata = {
      userId,
      email,
      createdAt: new Date().toISOString(),
    };

    await redisClient.setEx(redisKey, this.refreshTokenExpiry, JSON.stringify(metadata));

    return refreshToken;
  }
}
