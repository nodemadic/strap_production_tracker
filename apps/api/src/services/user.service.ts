/**
 * User Service
 * Story 4.1, Task 5: User Preferences
 *
 * Uses username as primary key (from Cognito/MockAuth).
 * Auto-creates user record on first access to preferences.
 */

import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import type { UserPreferences } from '@strap-tracker/shared/types';

/**
 * Get User Preferences
 * Task 5: AC #7
 * Retrieves user's board customization preferences
 *
 * Returns empty preferences if user doesn't exist yet (no 404).
 * User records are created on first preference save.
 */
export async function getUserPreferences(username: string): Promise<UserPreferences> {
  try {
    const user = await prisma.user.findUnique({
      where: { username },
      select: { preferences: true },
    });

    // Return empty preferences if user doesn't exist yet
    // User will be created on first preference update
    if (!user) {
      logger.debug(`User ${username} not found, returning empty preferences`);
      return {};
    }

    // Return preferences or empty object if null
    return (user.preferences as UserPreferences) || {};
  } catch (error) {
    logger.error('Error fetching user preferences:', error);
    throw new AppError('Failed to fetch user preferences', 500);
  }
}

/**
 * Update User Preferences
 * Task 5: AC #7
 * Saves user's board customization preferences
 *
 * Auto-creates user record if it doesn't exist (upsert).
 */
export async function updateUserPreferences(
  username: string,
  preferences: UserPreferences
): Promise<UserPreferences> {
  try {
    // Upsert: create user if doesn't exist, update if exists
    const updated = await prisma.user.upsert({
      where: { username },
      create: {
        username,
        preferences: preferences as any,
      },
      update: {
        preferences: preferences as any,
      },
      select: { preferences: true },
    });

    logger.info(`User ${username} preferences updated`);

    return (updated.preferences as UserPreferences) || {};
  } catch (error) {
    logger.error('Error updating user preferences:', error);
    throw new AppError('Failed to update user preferences', 500);
  }
}

/**
 * Ensure user exists in database
 * Creates a minimal user record if it doesn't exist.
 * Used by SavedSearch and other features that need a user record.
 */
export async function ensureUserExists(username: string): Promise<void> {
  try {
    await prisma.user.upsert({
      where: { username },
      create: { username },
      update: {}, // No-op if exists
    });
  } catch (error) {
    logger.error('Error ensuring user exists:', error);
    throw new AppError('Failed to ensure user exists', 500);
  }
}
