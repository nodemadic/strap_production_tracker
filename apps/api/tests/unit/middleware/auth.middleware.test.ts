/**
 * Unit Tests for Authentication and Authorization Middleware
 * Story 1.3: Modular Authentication System with RBAC
 */

import { Request, Response, NextFunction } from 'express';
import { authenticate, authorize } from '../../../src/middleware/auth.middleware';
import { getAuthProvider } from '../../../src/middleware/auth/authProviderFactory';
import { UnauthorizedError, ForbiddenError } from '../../../src/utils/errors';

// Mock dependencies
jest.mock('../../../src/middleware/auth/authProviderFactory');
jest.mock('../../../src/utils/logger');

const mockGetAuthProvider = getAuthProvider as jest.MockedFunction<typeof getAuthProvider>;

describe('Authentication Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockRequest = {
      headers: {},
    };
    mockResponse = {};
    mockNext = jest.fn();
  });

  describe('authenticate', () => {
    it('should authenticate valid Bearer token', async () => {
      mockRequest.headers = {
        authorization: 'Bearer valid-token',
      };

      const mockAuthProvider = {
        verify: jest.fn().mockResolvedValue({
          username: 'testusername',
          email: 'test@example.com',
          role: 'Engineer',
        }),
      };

      mockGetAuthProvider.mockReturnValue(mockAuthProvider as any);

      await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockAuthProvider.verify).toHaveBeenCalledWith('valid-token');
      expect(mockRequest.user).toEqual({
        id: 'testusername',
        username: 'testusername',
        email: 'test@example.com',
        role: 'Engineer',
      });
      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should throw UnauthorizedError if no Authorization header', async () => {
      mockRequest.headers = {};

      await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'No authentication token provided',
        })
      );
    });

    it('should throw UnauthorizedError if Authorization header format invalid', async () => {
      mockRequest.headers = {
        authorization: 'InvalidFormat token',
      };

      await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringContaining('Invalid authorization header format'),
        })
      );
    });

    it('should throw UnauthorizedError if token is missing', async () => {
      mockRequest.headers = {
        authorization: 'Bearer ',
      };

      const mockAuthProvider = {
        verify: jest.fn().mockRejectedValue(new UnauthorizedError('Invalid token')),
      };

      mockGetAuthProvider.mockReturnValue(mockAuthProvider as any);

      await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(UnauthorizedError));
    });

    it('should pass token verification errors to next', async () => {
      mockRequest.headers = {
        authorization: 'Bearer invalid-token',
      };

      const mockAuthProvider = {
        verify: jest.fn().mockRejectedValue(new UnauthorizedError('Token has expired')),
      };

      mockGetAuthProvider.mockReturnValue(mockAuthProvider as any);

      await authenticate(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Token has expired',
        })
      );
    });
  });
});

describe('Authorization Middleware', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockRequest = {
      user: {
        id: 'user-123',
        username: 'user-123',
        email: 'test@example.com',
        role: 'Engineer',
      },
    };
    mockResponse = {};
    mockNext = jest.fn();
  });

  describe('authorize', () => {
    it('should authorize user with correct role', () => {
      const middleware = authorize(['Engineer', 'Admin']);

      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should throw ForbiddenError for incorrect role', () => {
      mockRequest.user!.role = 'Technician';
      const middleware = authorize(['Engineer', 'Admin']);

      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 403,
          message: expect.stringContaining('not authorized'),
        })
      );
    });

    it('should throw UnauthorizedError if no user context', () => {
      delete mockRequest.user;
      const middleware = authorize(['Engineer']);

      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Authentication required',
        })
      );
    });

    it('should authorize Admin role', () => {
      mockRequest.user!.role = 'Admin';
      const middleware = authorize(['Admin']);

      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should handle multiple allowed roles', () => {
      mockRequest.user!.role = 'OrderManagement';
      const middleware = authorize(['Engineer', 'OrderManagement', 'Admin']);

      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith();
    });

    it('should be case-sensitive for roles', () => {
      mockRequest.user!.role = 'engineer'; // lowercase
      const middleware = authorize(['Engineer']); // uppercase

      middleware(mockRequest as Request, mockResponse as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(ForbiddenError));
    });
  });
});
