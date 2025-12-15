/**
 * Authentication and Authorization Middleware
 *
 * Provides Express middleware for:
 * - JWT token verification and user context attachment
 * - Role-based access control (RBAC)
 */

import { Request, Response, NextFunction } from 'express';
import { getAuthProvider } from './auth/authProviderFactory';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * Extend Express Request type to include user context
 *
 * IMPORTANT: `id` now contains the username (not UUID).
 * This simplifies audit trails - all services can use req.user.id for audit fields.
 * The username is the primary identifier from Cognito/MockAuth.
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: {
        id: string;       // Username (primary identifier) - NOT UUID
        username: string; // Same as id, kept for explicit clarity
        email: string;
        role: string;
      };
    }
  }
}

/**
 * Authentication Middleware
 *
 * Extracts Bearer token from Authorization header, verifies it using the
 * configured AuthProvider, and attaches user context to req.user.
 *
 * Usage:
 *   router.get('/protected', authenticate, handler);
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Extract Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      throw new UnauthorizedError('No authentication token provided');
    }

    // Expect format: "Bearer <token>"
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      throw new UnauthorizedError('Invalid authorization header format. Expected: Bearer <token>');
    }

    const token = parts[1];

    // Verify token using configured auth provider
    const authProvider = getAuthProvider();
    const payload = await authProvider.verify(token);

    // Attach user context to request
    // IMPORTANT: id is now the username (not UUID) for simplified audit trails
    const username = payload.username || payload.email;
    req.user = {
      id: username,        // Username as primary identifier
      username: username,  // Same value, explicit for clarity
      email: payload.email,
      role: payload.role,
    };

    logger.debug(`User ${payload.username || payload.email} authenticated for ${req.method} ${req.path}`);
    next();
  } catch (error) {
    // Pass authentication errors to error handler
    next(error);
  }
}

/**
 * Authorization Middleware Factory
 *
 * Creates middleware that checks if the authenticated user has one of
 * the specified roles.
 *
 * Usage:
 *   router.post('/workflows', authenticate, authorize(['Engineer', 'Admin']), handler);
 *   router.delete('/users/:id', authenticate, authorize(['Admin']), handler);
 *
 * @param allowedRoles - Array of roles that are authorized for this route
 * @returns Express middleware function
 */
export function authorize(allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      // User must be authenticated first
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      // Check if user's role is in allowed roles
      if (!allowedRoles.includes(req.user.role)) {
        logger.warn(
          `User ${req.user.email} with role ${req.user.role} attempted to access ${req.method} ${req.path} ` +
          `(requires one of: ${allowedRoles.join(', ')})`
        );
        throw new ForbiddenError(
          `Role ${req.user.role} is not authorized for this resource`
        );
      }

      logger.debug(`User ${req.user.email} authorized for ${req.method} ${req.path}`);
      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Optional Authentication Middleware
 *
 * Similar to authenticate(), but does not throw an error if no token is provided.
 * Useful for routes that have different behavior for authenticated vs anonymous users.
 *
 * Usage:
 *   router.get('/public-data', optionalAuth, handler);
 */
export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      // No token provided, continue without user context
      return next();
    }

    const parts = authHeader.split(' ');
    if (parts.length === 2 && parts[0] === 'Bearer') {
      const token = parts[1];
      const authProvider = getAuthProvider();
      const payload = await authProvider.verify(token);

      // IMPORTANT: id is now the username (not UUID)
      const username = payload.username || payload.email;
      req.user = {
        id: username,        // Username as primary identifier
        username: username,  // Same value, explicit for clarity
        email: payload.email,
        role: payload.role,
      };
    }

    next();
  } catch (error) {
    // Token was provided but invalid - continue without user context
    logger.debug('Invalid token in optionalAuth, continuing without user context');
    next();
  }
}
