/**
 * Local JWT Authentication Provider
 *
 * Implements JWT-based authentication with bcrypt password verification
 * and Redis-based refresh token storage with token rotation.
 */

import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { AuthProvider } from './AuthProvider';
import type { JWTPayload, AuthenticatedUser } from '@strap-tracker/shared/src/types';
import { UnauthorizedError } from '../../utils/errors';
import { redisClient } from '../../utils/redis';
import { config } from '../../utils/config';
import { logger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

export class LocalAuthProvider implements AuthProvider {
  private readonly jwtSecret: string;
  private readonly jwtExpiry: string;
  private readonly refreshTokenExpiry: number = 7 * 24 * 60 * 60; // 7 days in seconds

  constructor() {
    this.jwtSecret = config.jwtSecret;
    this.jwtExpiry = config.jwtExpiry;
  }

  /**
   * Authenticate user with email and password
   */
  async authenticate(credentials: { email: string; password: string }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    const { email, password } = credentials;

    // Find active user by email
    const user = await prisma.user.findFirst({
      where: {
        email,
        isActive: true,
      },
    });

    if (!user) {
      logger.warn(`Failed login attempt for email: ${email}`);
      throw new UnauthorizedError('Invalid email or password');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      logger.warn(`Failed login attempt for email: ${email} - invalid password`);
      throw new UnauthorizedError('Invalid email or password');
    }

    // Update last login timestamp
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Generate tokens
    const token = this.generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const refreshToken = await this.generateRefreshToken(user.id, user.email);

    logger.info(`User ${user.email} authenticated successfully`);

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
   * Verify JWT access token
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
   */
  async refresh(refreshToken: string): Promise<{ token: string; refreshToken: string }> {
    // Parse refresh token (format: userId:tokenId)
    const parts = refreshToken.split(':');
    if (parts.length !== 2) {
      throw new UnauthorizedError('Invalid refresh token format');
    }

    const [userId, tokenId] = parts;
    const redisKey = `refresh_token:${userId}:${tokenId}`;

    // Verify refresh token exists in Redis
    const storedToken = await redisClient.get(redisKey);
    if (!storedToken) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    // Get user from database
    const user = await prisma.user.findFirst({
      where: {
        id: userId,
        isActive: true,
      },
    });

    if (!user) {
      throw new UnauthorizedError('User not found or inactive');
    }

    // Delete old refresh token (token rotation)
    await redisClient.del(redisKey);

    // Generate new token pair
    const newAccessToken = this.generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const newRefreshToken = await this.generateRefreshToken(user.id, user.email);

    logger.info(`Tokens refreshed for user ${user.email}`);

    return {
      token: newAccessToken,
      refreshToken: newRefreshToken,
    };
  }

  /**
   * Generate JWT access token
   */
  private generateAccessToken(payload: JWTPayload): string {
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiry as string | number,
      algorithm: 'HS256',
    } as jwt.SignOptions);
  }

  /**
   * Generate and store refresh token in Redis
   */
  private async generateRefreshToken(userId: string, email: string): Promise<string> {
    const tokenId = uuidv4();
    const refreshToken = `${userId}:${tokenId}`;
    const redisKey = `refresh_token:${userId}:${tokenId}`;

    const metadata = {
      userId,
      email,
      createdAt: new Date().toISOString(),
    };

    // Store in Redis with expiry
    await redisClient.setEx(redisKey, this.refreshTokenExpiry, JSON.stringify(metadata));

    return refreshToken;
  }

  /**
   * Revoke refresh token (for logout)
   */
  async revokeRefreshToken(refreshToken: string): Promise<void> {
    const parts = refreshToken.split(':');
    if (parts.length !== 2) {
      return; // Invalid format, nothing to revoke
    }

    const [userId, tokenId] = parts;
    const redisKey = `refresh_token:${userId}:${tokenId}`;

    await redisClient.del(redisKey);
    logger.info(`Refresh token revoked for user ${userId}`);
  }
}
