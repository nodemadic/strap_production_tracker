/**
 * User Controller
 * Story 4.1, Task 5: User Preferences
 */

import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { getUserPreferences, updateUserPreferences } from '../services/user.service';
import { updateUserPreferencesBodySchema } from '../schemas/user.schema';

/**
 * GET /users/:id/preferences
 * Task 5: AC #7
 * Retrieves user preferences for board customization
 */
export async function getUserPreferencesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.params.id;

    // Authorization: Users can only access their own preferences
    // @ts-ignore - User attached by auth middleware
    const requestingUserId = req.user?.userId;
    // @ts-ignore
    const requestingUserRole = req.user?.role;

    // Allow user to access own preferences, or Admin to access any
    if (requestingUserId !== userId && requestingUserRole !== 'Admin') {
      throw new AppError('Unauthorized: You can only access your own preferences', 403);
    }

    const preferences = await getUserPreferences(userId);

    res.json({ preferences });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /users/:id/preferences
 * Task 5: AC #7
 * Updates user preferences for board customization
 */
export async function updateUserPreferencesHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.params.id;

    // Authorization: Users can only update their own preferences
    // @ts-ignore - User attached by auth middleware
    const requestingUserId = req.user?.userId;
    // @ts-ignore
    const requestingUserRole = req.user?.role;

    // Allow user to update own preferences, or Admin to update any
    if (requestingUserId !== userId && requestingUserRole !== 'Admin') {
      throw new AppError('Unauthorized: You can only update your own preferences', 403);
    }

    // Validate request body
    const parsed = updateUserPreferencesBodySchema.parse(req.body);

    const updatedPreferences = await updateUserPreferences(userId, parsed.preferences as any);

    res.json({ preferences: updatedPreferences });
  } catch (error) {
    if (error instanceof z.ZodError) {
      logger.error('User preferences validation error:', error.errors);
      next(new AppError('Invalid preferences format', 400));
    } else {
      next(error);
    }
  }
}
