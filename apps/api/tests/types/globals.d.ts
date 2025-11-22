/**
 * Global TypeScript declarations for test utilities
 */

declare global {
  /**
   * Cleanup all database tables in FK-safe order
   */
  function cleanupDatabase(): Promise<void>;

  /**
   * Cleanup test data by SKU/UID prefix
   * @param prefix - Prefix to match (e.g., 'TEST-')
   */
  function cleanupTestDataByPrefix(prefix: string): Promise<void>;

  /**
   * Cleanup specific test users and all their related data
   * @param userIds - Array of user IDs to delete
   */
  function cleanupTestUsers(userIds: string[]): Promise<void>;
}

export {};
