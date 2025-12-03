/**
 * Unit Tests for CognitoAuthProvider
 * Story 6.0.2: AWS Cognito Authentication
 */

import { UnauthorizedError, ValidationError } from '../../../../src/utils/errors';

// Mock dependencies - must be before imports
jest.mock('@aws-sdk/client-cognito-identity-provider');
jest.mock('jwks-rsa');
jest.mock('jsonwebtoken');
jest.mock('../../../../src/utils/logger');
jest.mock('../../../../src/utils/config', () => ({
  config: {
    cognitoRegion: 'us-east-1',
    cognitoUserPoolId: 'us-east-1_TestPool',
    cognitoClientId: 'test-client-id',
  },
}));
jest.mock('../../../../src/utils/prisma', () => ({
  prisma: {
    user: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
  },
}));

import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  NotAuthorizedException,
  UserNotFoundException,
  UserNotConfirmedException,
  PasswordResetRequiredException,
  InvalidParameterException,
} from '@aws-sdk/client-cognito-identity-provider';
import jwksClient from 'jwks-rsa';
import jwt from 'jsonwebtoken';
import { CognitoAuthProvider } from '../../../../src/middleware/auth/CognitoAuthProvider';
import { prisma } from '../../../../src/utils/prisma';

// Get typed mock access
const mockPrisma = prisma.user as unknown as {
  findFirst: jest.Mock;
  findUnique: jest.Mock;
  update: jest.Mock;
  create: jest.Mock;
};

const mockCognitoSend = jest.fn();
const mockJwksGetSigningKey = jest.fn();

// Mock implementations
(CognitoIdentityProviderClient as unknown as jest.Mock).mockImplementation(() => ({
  send: mockCognitoSend,
}));

(jwksClient as unknown as jest.Mock).mockImplementation(() => ({
  getSigningKey: mockJwksGetSigningKey,
}));

describe('CognitoAuthProvider', () => {
  let authProvider: CognitoAuthProvider;

  beforeEach(() => {
    jest.clearAllMocks();
    authProvider = new CognitoAuthProvider();
  });

  describe('authenticate', () => {
    const mockCognitoResponse = {
      AuthenticationResult: {
        IdToken: 'mock-id-token',
        AccessToken: 'mock-access-token',
        RefreshToken: 'mock-refresh-token',
      },
    };

    const mockIdTokenClaims = {
      sub: 'cognito-sub-123',
      email: 'test@example.com',
      name: 'Test User',
      'custom:role': 'Engineer',
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    };

    beforeEach(() => {
      (jwt.decode as jest.Mock).mockReturnValue(mockIdTokenClaims);
    });

    it('should authenticate with valid credentials and create new user', async () => {
      mockCognitoSend.mockResolvedValue(mockCognitoResponse);
      mockPrisma.findUnique.mockResolvedValue(null); // No user with cognitoSub
      mockPrisma.create.mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Engineer',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
        lastLoginAt: new Date(),
      });

      const result = await authProvider.authenticate({
        email: 'test@example.com',
        password: 'Test123!',
      });

      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('token', 'mock-access-token');
      expect(result).toHaveProperty('refreshToken', 'mock-refresh-token');
      expect(result.user.email).toBe('test@example.com');
      expect(result.user.role).toBe('Engineer');
      expect(mockCognitoSend).toHaveBeenCalledWith(expect.any(InitiateAuthCommand));
    });

    it('should authenticate with valid credentials and update existing user by cognitoSub', async () => {
      mockCognitoSend.mockResolvedValue(mockCognitoResponse);
      mockPrisma.findUnique.mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Technician',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
        lastLoginAt: null,
      });
      mockPrisma.update.mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Engineer',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
        lastLoginAt: new Date(),
      });

      const result = await authProvider.authenticate({
        email: 'test@example.com',
        password: 'Test123!',
      });

      expect(result.user.email).toBe('test@example.com');
      expect(mockPrisma.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: {
          lastLoginAt: expect.any(Date),
          role: 'Engineer',
        },
      });
    });

    it('should link existing user by email on first Cognito login', async () => {
      mockCognitoSend.mockResolvedValue(mockCognitoResponse);
      mockPrisma.findUnique
        .mockResolvedValueOnce(null) // No user with cognitoSub
        .mockResolvedValueOnce({
          // User found by email
          id: 'user-123',
          email: 'test@example.com',
          name: 'Test User',
          role: 'Technician',
          cognitoSub: null,
          isActive: true,
          lastLoginAt: null,
        });
      mockPrisma.update.mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Engineer',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
        lastLoginAt: new Date(),
      });

      const result = await authProvider.authenticate({
        email: 'test@example.com',
        password: 'Test123!',
      });

      expect(result.user.email).toBe('test@example.com');
      expect(mockPrisma.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: expect.objectContaining({
          cognitoSub: 'cognito-sub-123',
        }),
      });
    });

    it('should default role to Admin when custom:role is not set', async () => {
      const idTokenWithoutRole = { ...mockIdTokenClaims, 'custom:role': undefined };
      (jwt.decode as jest.Mock).mockReturnValue(idTokenWithoutRole);
      mockCognitoSend.mockResolvedValue(mockCognitoResponse);
      mockPrisma.findUnique.mockResolvedValue(null);
      mockPrisma.create.mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Admin',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
        lastLoginAt: new Date(),
      });

      const result = await authProvider.authenticate({
        email: 'test@example.com',
        password: 'Test123!',
      });

      expect(result.user.role).toBe('Admin');
    });

    it('should throw UnauthorizedError for NotAuthorizedException', async () => {
      mockCognitoSend.mockRejectedValue(new NotAuthorizedException({ message: 'Invalid', $metadata: {} }));

      await expect(
        authProvider.authenticate({
          email: 'test@example.com',
          password: 'wrong-password',
        })
      ).rejects.toThrow(UnauthorizedError);
    });

    it('should throw UnauthorizedError for UserNotFoundException', async () => {
      mockCognitoSend.mockRejectedValue(new UserNotFoundException({ message: 'Not found', $metadata: {} }));

      await expect(
        authProvider.authenticate({
          email: 'nonexistent@example.com',
          password: 'Test123!',
        })
      ).rejects.toThrow(UnauthorizedError);
    });

    it('should throw UnauthorizedError for UserNotConfirmedException', async () => {
      mockCognitoSend.mockRejectedValue(
        new UserNotConfirmedException({ message: 'Not confirmed', $metadata: {} })
      );

      await expect(
        authProvider.authenticate({
          email: 'unconfirmed@example.com',
          password: 'Test123!',
        })
      ).rejects.toThrow('User account not confirmed');
    });

    it('should throw UnauthorizedError for PasswordResetRequiredException', async () => {
      mockCognitoSend.mockRejectedValue(
        new PasswordResetRequiredException({ message: 'Reset required', $metadata: {} })
      );

      await expect(
        authProvider.authenticate({
          email: 'reset@example.com',
          password: 'Test123!',
        })
      ).rejects.toThrow('Password reset required');
    });

    it('should throw ValidationError for InvalidParameterException', async () => {
      mockCognitoSend.mockRejectedValue(
        new InvalidParameterException({ message: 'Invalid params', $metadata: {} })
      );

      await expect(
        authProvider.authenticate({
          email: '',
          password: '',
        })
      ).rejects.toThrow(ValidationError);
    });

    it('should throw UnauthorizedError when no authentication result returned', async () => {
      mockCognitoSend.mockResolvedValue({});

      await expect(
        authProvider.authenticate({
          email: 'test@example.com',
          password: 'Test123!',
        })
      ).rejects.toThrow('Authentication failed - no result returned');
    });

    it('should throw UnauthorizedError when tokens are missing', async () => {
      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          IdToken: 'mock-id-token',
          AccessToken: 'mock-access-token',
          // Missing RefreshToken
        },
      });

      await expect(
        authProvider.authenticate({
          email: 'test@example.com',
          password: 'Test123!',
        })
      ).rejects.toThrow('Authentication failed - missing tokens');
    });
  });

  describe('verify', () => {
    it('should verify valid access token and return user payload', async () => {
      const mockAccessTokenClaims = {
        sub: 'cognito-sub-123',
        client_id: 'test-client-id',
        token_use: 'access',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      };

      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Engineer',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
      };

      mockJwksGetSigningKey.mockImplementation((kid, callback) => {
        callback(null, { getPublicKey: () => 'mock-public-key' });
      });

      (jwt.verify as unknown as jest.Mock).mockImplementation(
        (token, getKey, options, callback) => {
          callback(null, mockAccessTokenClaims);
        }
      );

      mockPrisma.findFirst.mockResolvedValue(mockUser);

      const result = await authProvider.verify('mock-access-token');

      expect(result.userId).toBe('user-123');
      expect(result.email).toBe('test@example.com');
      expect(result.role).toBe('Engineer');
    });

    it('should throw UnauthorizedError for expired token', async () => {
      mockJwksGetSigningKey.mockImplementation((kid, callback) => {
        callback(null, { getPublicKey: () => 'mock-public-key' });
      });

      (jwt.verify as unknown as jest.Mock).mockImplementation(
        (token, getKey, options, callback) => {
          const error = new Error('jwt expired') as Error & { name: string };
          error.name = 'TokenExpiredError';
          callback(error, null);
        }
      );

      await expect(authProvider.verify('expired-token')).rejects.toThrow('Token has expired');
    });

    it('should throw UnauthorizedError for invalid token', async () => {
      mockJwksGetSigningKey.mockImplementation((kid, callback) => {
        callback(null, { getPublicKey: () => 'mock-public-key' });
      });

      (jwt.verify as unknown as jest.Mock).mockImplementation(
        (token, getKey, options, callback) => {
          const error = new Error('invalid token') as Error & { name: string };
          error.name = 'JsonWebTokenError';
          callback(error, null);
        }
      );

      await expect(authProvider.verify('invalid-token')).rejects.toThrow('Invalid token');
    });

    it('should throw UnauthorizedError for non-access token type', async () => {
      const mockIdTokenClaims = {
        sub: 'cognito-sub-123',
        token_use: 'id', // Wrong type
      };

      mockJwksGetSigningKey.mockImplementation((kid, callback) => {
        callback(null, { getPublicKey: () => 'mock-public-key' });
      });

      (jwt.verify as unknown as jest.Mock).mockImplementation(
        (token, getKey, options, callback) => {
          callback(null, mockIdTokenClaims);
        }
      );

      await expect(authProvider.verify('id-token')).rejects.toThrow('Invalid token type');
    });

    it('should throw UnauthorizedError for inactive user', async () => {
      const mockAccessTokenClaims = {
        sub: 'cognito-sub-123',
        client_id: 'test-client-id',
        token_use: 'access',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      };

      mockJwksGetSigningKey.mockImplementation((kid, callback) => {
        callback(null, { getPublicKey: () => 'mock-public-key' });
      });

      (jwt.verify as unknown as jest.Mock).mockImplementation(
        (token, getKey, options, callback) => {
          callback(null, mockAccessTokenClaims);
        }
      );

      mockPrisma.findFirst.mockResolvedValue(null); // User not found or inactive

      await expect(authProvider.verify('valid-token')).rejects.toThrow('User not found or inactive');
    });
  });

  describe('refresh', () => {
    it('should refresh tokens with valid refresh token', async () => {
      const mockRefreshResponse = {
        AuthenticationResult: {
          AccessToken: 'new-access-token',
          IdToken: 'new-id-token',
          // RefreshToken not returned - Cognito reuses existing one
        },
      };

      const mockIdTokenClaims = {
        sub: 'cognito-sub-123',
        email: 'test@example.com',
        name: 'Test User',
        'custom:role': 'Engineer',
      };

      mockCognitoSend.mockResolvedValue(mockRefreshResponse);
      (jwt.decode as jest.Mock).mockReturnValue(mockIdTokenClaims);
      mockPrisma.findUnique.mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Engineer',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
      });
      mockPrisma.update.mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Engineer',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
        lastLoginAt: new Date(),
      });

      const result = await authProvider.refresh('mock-refresh-token');

      expect(result.token).toBe('new-access-token');
      expect(result.refreshToken).toBe('mock-refresh-token'); // Original token reused
      expect(mockCognitoSend).toHaveBeenCalledWith(expect.any(InitiateAuthCommand));
    });

    it('should return new refresh token when Cognito provides one', async () => {
      const mockRefreshResponse = {
        AuthenticationResult: {
          AccessToken: 'new-access-token',
          IdToken: 'new-id-token',
          RefreshToken: 'new-refresh-token',
        },
      };

      mockCognitoSend.mockResolvedValue(mockRefreshResponse);
      (jwt.decode as jest.Mock).mockReturnValue({
        sub: 'cognito-sub-123',
        email: 'test@example.com',
      });
      mockPrisma.findUnique.mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Engineer',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
      });
      mockPrisma.update.mockResolvedValue({});

      const result = await authProvider.refresh('old-refresh-token');

      expect(result.refreshToken).toBe('new-refresh-token');
    });

    it('should throw UnauthorizedError for invalid refresh token', async () => {
      mockCognitoSend.mockRejectedValue(new NotAuthorizedException({ message: 'Invalid', $metadata: {} }));

      await expect(authProvider.refresh('invalid-refresh-token')).rejects.toThrow(UnauthorizedError);
    });

    it('should throw UnauthorizedError when no result returned', async () => {
      mockCognitoSend.mockResolvedValue({});

      await expect(authProvider.refresh('mock-refresh-token')).rejects.toThrow(
        'Token refresh failed - no result returned'
      );
    });

    it('should throw UnauthorizedError when access token is missing', async () => {
      mockCognitoSend.mockResolvedValue({
        AuthenticationResult: {
          // Missing AccessToken
          IdToken: 'new-id-token',
        },
      });

      await expect(authProvider.refresh('mock-refresh-token')).rejects.toThrow(
        'Token refresh failed - missing access token'
      );
    });
  });

  describe('user sync logic', () => {
    it('should sync role from Cognito on each login', async () => {
      const mockCognitoResponse = {
        AuthenticationResult: {
          IdToken: 'mock-id-token',
          AccessToken: 'mock-access-token',
          RefreshToken: 'mock-refresh-token',
        },
      };

      // User currently has Technician role in DB
      const existingUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Technician',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
        lastLoginAt: null,
      };

      // Cognito says user should be Admin now
      const idTokenClaims = {
        sub: 'cognito-sub-123',
        email: 'test@example.com',
        name: 'Test User',
        'custom:role': 'Admin',
      };

      mockCognitoSend.mockResolvedValue(mockCognitoResponse);
      (jwt.decode as jest.Mock).mockReturnValue(idTokenClaims);
      mockPrisma.findUnique.mockResolvedValue(existingUser);
      mockPrisma.update.mockResolvedValue({
        ...existingUser,
        role: 'Admin',
        lastLoginAt: new Date(),
      });

      const result = await authProvider.authenticate({
        email: 'test@example.com',
        password: 'Test123!',
      });

      expect(result.user.role).toBe('Admin');
      expect(mockPrisma.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: {
          lastLoginAt: expect.any(Date),
          role: 'Admin',
        },
      });
    });

    it('should update lastLoginAt on each login', async () => {
      const mockCognitoResponse = {
        AuthenticationResult: {
          IdToken: 'mock-id-token',
          AccessToken: 'mock-access-token',
          RefreshToken: 'mock-refresh-token',
        },
      };

      const existingUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
        role: 'Engineer',
        cognitoSub: 'cognito-sub-123',
        isActive: true,
        lastLoginAt: new Date('2024-01-01'),
      };

      mockCognitoSend.mockResolvedValue(mockCognitoResponse);
      (jwt.decode as jest.Mock).mockReturnValue({
        sub: 'cognito-sub-123',
        email: 'test@example.com',
        'custom:role': 'Engineer',
      });
      mockPrisma.findUnique.mockResolvedValue(existingUser);
      mockPrisma.update.mockImplementation((args) => Promise.resolve({
        ...existingUser,
        lastLoginAt: args.data.lastLoginAt,
      }));

      await authProvider.authenticate({
        email: 'test@example.com',
        password: 'Test123!',
      });

      expect(mockPrisma.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: {
          lastLoginAt: expect.any(Date),
          role: 'Engineer',
        },
      });
    });
  });
});
