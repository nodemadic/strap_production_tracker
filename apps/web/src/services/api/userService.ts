/**
 * User Service
 * Story 4.1: Kanban Board Interface
 * Handles user preferences API calls
 */

import { apiClient } from './client';
import type { UserPreferences } from '@strap-tracker/shared/types';

const USERS_BASE_URL = '/users';

/**
 * Get user preferences (AC #7)
 */
export const getUserPreferences = async (userId: string): Promise<UserPreferences> => {
  const response = await apiClient.get<{ preferences: UserPreferences }>(
    `${USERS_BASE_URL}/${userId}/preferences`
  );
  return response.data.preferences;
};

/**
 * Update user preferences (AC #7)
 */
export const updateUserPreferences = async (
  userId: string,
  preferences: UserPreferences
): Promise<UserPreferences> => {
  const response = await apiClient.put<{ preferences: UserPreferences }>(
    `${USERS_BASE_URL}/${userId}/preferences`,
    { preferences }
  );
  return response.data.preferences;
};
