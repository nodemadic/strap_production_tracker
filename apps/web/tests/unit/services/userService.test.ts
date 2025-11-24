import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getUserPreferences, updateUserPreferences } from '../../../src/services/api/userService';
import { apiClient } from '../../../src/services/api/client';
import type { UserPreferences } from '@strap-tracker/shared/types';

// Mock axios client
vi.mock('../../../src/services/api/client', () => ({
  apiClient: {
    get: vi.fn(),
    put: vi.fn(),
  },
}));

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('userService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getUserPreferences', () => {
    it('should fetch user preferences', async () => {
      const mockPreferences: UserPreferences = {
        kanbanBoard: {
          columnWidths: { 0: 300, 1: 350 },
          collapsedColumns: [2],
          sortOrder: 'priority',
        },
      };

      vi.mocked(apiClient.get).mockResolvedValue({
        data: { preferences: mockPreferences },
      });

      const result = await getUserPreferences('user-1');

      expect(apiClient.get).toHaveBeenCalledWith('/users/user-1/preferences');
      expect(result).toEqual(mockPreferences);
    });

    it('should handle empty preferences', async () => {
      vi.mocked(apiClient.get).mockResolvedValue({
        data: { preferences: {} },
      });

      const result = await getUserPreferences('user-1');

      expect(result).toEqual({});
    });

    it('should handle API errors', async () => {
      vi.mocked(apiClient.get).mockRejectedValue(new Error('API Error'));

      await expect(getUserPreferences('user-1')).rejects.toThrow('API Error');
    });
  });

  describe('updateUserPreferences', () => {
    it('should update user preferences', async () => {
      const preferences: UserPreferences = {
        kanbanBoard: {
          columnWidths: { 0: 300, 1: 350 },
          collapsedColumns: [],
          sortOrder: 'duration',
        },
      };

      vi.mocked(apiClient.put).mockResolvedValue({
        data: { preferences },
      });

      const result = await updateUserPreferences('user-1', preferences);

      expect(apiClient.put).toHaveBeenCalledWith('/users/user-1/preferences', {
        preferences,
      });
      expect(result).toEqual(preferences);
    });

    it('should handle partial preferences update', async () => {
      const preferences: UserPreferences = {
        kanbanBoard: {
          columnWidths: { 0: 400 },
        },
      };

      vi.mocked(apiClient.put).mockResolvedValue({
        data: { preferences },
      });

      const result = await updateUserPreferences('user-1', preferences);

      expect(result).toEqual(preferences);
    });

    it('should handle API errors', async () => {
      const preferences: UserPreferences = {
        kanbanBoard: {
          columnWidths: { 0: 300 },
        },
      };

      vi.mocked(apiClient.put).mockRejectedValue(new Error('Update failed'));

      await expect(updateUserPreferences('user-1', preferences)).rejects.toThrow('Update failed');
    });
  });
});
