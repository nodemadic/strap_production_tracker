/**
 * Unit Tests for LocalAuthProvider
 * Story 1.3: Modular Authentication System with RBAC
 */

import { LocalAuthProvider } from '../../../src/middleware/auth/LocalAuthProvider';
import { redisClient } from '../../../src/utils/redis';
import { UnauthorizedError } from '../../../src/utils/errors';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

// Mock dependencies - must be before imports
jest.mock('../../../src/utils/redis');
jest.mock('../../../src/utils/logger');
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
  },
}));

import { prisma } from '../../../src/utils/prisma';

// Get typed mock access
const mockPrisma = prisma.user as unknown as {
  findFirst: jest.Mock;
  findUnique: jest.Mock;
  update: jest.Mock;
  create: jest.Mock;
};

describe('LocalAuthProvider', () => {
  let authProvider: LocalAuthProvider;

  beforeEach(() => {
    authProvider = new LocalAuthProvider();
    jest.clearAllMocks();
  });

  describe('authenticate', () => {
    it('should authenticate with valid credentials', async () => {
      const password = 'Test123!';
      const passwordHash = await bcrypt.hash(password, 10);

      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
        lastLoginAt: null,
      };

      mockPrisma.findFirst.mockResolvedValue(mockUser);
      mockPrisma.update.mockResolvedValue({ ...mockUser, lastLoginAt: new Date() });
      (redisClient.setEx as jest.Mock).mockResolvedValue('OK');

      const result = await authProvider.authenticate({
        email: 'test@example.com',
        password,
      });

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('token');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe('test@example.com');
      expect(result.user.role).toBe('Engineer');
      expect(mockPrisma.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: { lastLoginAt: expect.any(Date) },
      });
    });

    it('should throw UnauthorizedError for non-existent user', async () => {
      mockPrisma.findFirst.mockResolvedValue(null);

      await expect(
        authProvider.authenticate({
          email: 'nonexistent@example.com',
          password: 'Test123!',
        })
      ).rejects.toThrow(UnauthorizedError);
    });

    it('should throw UnauthorizedError for invalid password', async () => {
      const passwordHash = await bcrypt.hash('correct password', 10);

      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash,
        isActive: true,
      };

      mockPrisma.findFirst.mockResolvedValue(mockUser);

      await expect(
        authProvider.authenticate({
          email: 'test@example.com',
          password: 'wrong-password',
        })
      ).rejects.toThrow(UnauthorizedError);
    });

    it('should store refresh token in Redis', async () => {
      const password = 'Test123!';
      const passwordHash = await bcrypt.hash(password, 10);

      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
        lastLoginAt: null,
      };

      mockPrisma.findFirst.mockResolvedValue(mockUser);
      mockPrisma.update.mockResolvedValue(mockUser);
      (redisClient.setEx as jest.Mock).mockResolvedValue('OK');

      await authProvider.authenticate({
        email: 'test@example.com',
        password,
      });

      expect(redisClient.setEx).toHaveBeenCalledWith(
        expect.stringMatching(/^refresh_token:user-123:/),
        7 * 24 * 60 * 60, // 7 days
        expect.any(String)
      );
    });
  });

  describe('verify', () => {
    it('should verify valid JWT token', async () => {
      const payload = {
        userId: 'user-123',
        email: 'test@example.com',
        role: 'Engineer',
      };

      const token = jwt.sign(payload, process.env.JWT_SECRET || 'test-secret', {
        expiresIn: '15m',
      });

      const result = await authProvider.verify(token);

      expect(result.userId).toBe('user-123');
      expect(result.email).toBe('test@example.com');
      expect(result.role).toBe('Engineer');
    });

    it('should throw UnauthorizedError for expired token', async () => {
      const payload = {
        userId: 'user-123',
        email: 'test@example.com',
        role: 'Engineer',
      };

      const token = jwt.sign(payload, process.env.JWT_SECRET || 'test-secret', {
        expiresIn: '-1s', // Already expired
      });

      await expect(authProvider.verify(token)).rejects.toThrow('Token has expired');
    });

    it('should throw UnauthorizedError for invalid token', async () => {
      const invalidToken = 'invalid.token.here';

      await expect(authProvider.verify(invalidToken)).rejects.toThrow('Invalid token');
    });

    it('should throw UnauthorizedError for token with wrong secret', async () => {
      const payload = {
        userId: 'user-123',
        email: 'test@example.com',
        role: 'Engineer',
      };

      const token = jwt.sign(payload, 'wrong-secret', {
        expiresIn: '15m',
      });

      await expect(authProvider.verify(token)).rejects.toThrow('Invalid token');
    });
  });

  describe('refresh', () => {
    it('should refresh valid refresh token', async () => {
      const refreshToken = 'user-123:token-id-456';
      const storedMetadata = JSON.stringify({
        userId: 'user-123',
        email: 'test@example.com',
        createdAt: new Date().toISOString(),
      });

      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Engineer',
        isActive: true,
      };

      (redisClient.get as jest.Mock).mockResolvedValue(storedMetadata);
      (redisClient.del as jest.Mock).mockResolvedValue(1);
      (redisClient.setEx as jest.Mock).mockResolvedValue('OK');
      mockPrisma.findFirst.mockResolvedValue(mockUser);

      const result = await authProvider.refresh(refreshToken);

      expect(result).toHaveProperty('token');
      expect(result).toHaveProperty('refreshToken');
      expect(redisClient.del).toHaveBeenCalledWith('refresh_token:user-123:token-id-456');
      expect(redisClient.setEx).toHaveBeenCalled();
    });

    it('should throw UnauthorizedError for invalid refresh token format', async () => {
      const invalidToken = 'invalid-format';

      await expect(authProvider.refresh(invalidToken)).rejects.toThrow('Invalid refresh token format');
    });

    it('should throw UnauthorizedError for non-existent refresh token', async () => {
      const refreshToken = 'user-123:token-id-456';
      (redisClient.get as jest.Mock).mockResolvedValue(null);

      await expect(authProvider.refresh(refreshToken)).rejects.toThrow(
        'Invalid or expired refresh token'
      );
    });

    it('should throw UnauthorizedError for inactive user', async () => {
      const refreshToken = 'user-123:token-id-456';
      const storedMetadata = JSON.stringify({
        userId: 'user-123',
        email: 'test@example.com',
        createdAt: new Date().toISOString(),
      });

      (redisClient.get as jest.Mock).mockResolvedValue(storedMetadata);
      mockPrisma.findFirst.mockResolvedValue(null); // User not found or inactive

      await expect(authProvider.refresh(refreshToken)).rejects.toThrow(
        'User not found or inactive'
      );
    });
  });

  describe('revokeRefreshToken', () => {
    it('should revoke valid refresh token', async () => {
      const refreshToken = 'user-123:token-id-456';
      (redisClient.del as jest.Mock).mockResolvedValue(1);

      await authProvider.revokeRefreshToken(refreshToken);

      expect(redisClient.del).toHaveBeenCalledWith('refresh_token:user-123:token-id-456');
    });

    it('should handle invalid refresh token format gracefully', async () => {
      const invalidToken = 'invalid-format';

      await expect(authProvider.revokeRefreshToken(invalidToken)).resolves.not.toThrow();
      expect(redisClient.del).not.toHaveBeenCalled();
    });
  });
});
