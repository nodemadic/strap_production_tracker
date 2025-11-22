/**
 * User Service
 * Story 4.1, Task 5: User Preferences
 */

import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import type { UserPreferences } from '@strap-tracker/shared/types';

/**
 * Get User Preferences
 * Task 5: AC #7
 * Retrieves user's board customization preferences
 */
export async function getUserPreferences(userId: string): Promise<UserPreferences> {
  try {
    const user: any = await prisma.user.findUnique({
      where: { id: userId },
      select: { preferences: true } as any,
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Return preferences or empty object if null
    return (user.preferences as UserPreferences) || {};
  } catch (error) {
    logger.error('Error fetching user preferences:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to fetch user preferences', 500);
  }
}

/**
 * Update User Preferences
 * Task 5: AC #7
 * Saves user's board customization preferences
 */
export async function updateUserPreferences(
  userId: string,
  preferences: any
): Promise<UserPreferences> {
  try {
    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Update preferences
    const updated: any = await prisma.user.update({
      where: { id: userId },
      data: {
        preferences: preferences as any,
        updatedAt: new Date(),
      } as any,
      select: { preferences: true } as any,
    });

    logger.info(`User ${userId} preferences updated`);

    return (updated.preferences as UserPreferences) || {};
  } catch (error) {
    logger.error('Error updating user preferences:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to update user preferences', 500);
  }
}
