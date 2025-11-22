/**
 * Authentication Controller
 *
 * Handles authentication-related requests:
 * - Login (issue tokens)
 * - Refresh tokens
 * - Logout (revoke tokens)
 * - Get current user info
 */

import { Request, Response, NextFunction } from 'express';
import { getAuthProvider } from '../middleware/auth/authProviderFactory';
import { LocalAuthProvider } from '../middleware/auth/LocalAuthProvider';
import { loginSchema, refreshTokenSchema, logoutSchema } from '../schemas/auth.schema';
import { ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * POST /api/v1/auth/login
 * Authenticate user and issue JWT tokens
 */
export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = loginSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { email, password } = validationResult.data;

    // Authenticate using configured provider
    const authProvider = getAuthProvider();
    const result = await authProvider.authenticate({ email, password });

    logger.info(`User ${email} logged in successfully`);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/auth/refresh
 * Exchange refresh token for new access token
 */
export async function refresh(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = refreshTokenSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { refreshToken } = validationResult.data;

    // Refresh tokens using configured provider
    const authProvider = getAuthProvider();
    const result = await authProvider.refresh(refreshToken);

    logger.info('Access token refreshed successfully');

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/auth/logout
 * Revoke refresh token (logout user)
 */
export async function logout(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = logoutSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { refreshToken } = validationResult.data;

    // Only LocalAuthProvider has revoke functionality
    const authProvider = getAuthProvider();
    if (authProvider instanceof LocalAuthProvider) {
      await authProvider.revokeRefreshToken(refreshToken);
    }

    logger.info('User logged out successfully');

    res.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/auth/me
 * Get current authenticated user information
 */
export async function getCurrentUser(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // User must be authenticated (middleware ensures req.user exists)
    if (!req.user) {
      throw new Error('User context not found - authenticate middleware required');
    }

    // Note: We could fetch full user data from database here if needed
    // For now, return the user context from the JWT token
    res.status(200).json({
      id: req.user.id,
      email: req.user.email,
      role: req.user.role,
    });
  } catch (error) {
    next(error);
  }
}
