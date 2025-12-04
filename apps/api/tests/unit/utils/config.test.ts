/**
 * Configuration Tests
 * Story 6.0.6: Local Development Workflow
 */

import { isValidSQLiteUrl } from '../../../src/utils/config';

describe('Config Utilities', () => {
  describe('isValidSQLiteUrl', () => {
    it('should return true for valid SQLite file URLs', () => {
      expect(isValidSQLiteUrl('file:./dev.db')).toBe(true);
      expect(isValidSQLiteUrl('file:./src/prisma/dev.db')).toBe(true);
      expect(isValidSQLiteUrl('file:/absolute/path/dev.db')).toBe(true);
    });

    it('should return false for non-SQLite URLs', () => {
      expect(isValidSQLiteUrl('postgresql://localhost:5432/db')).toBe(false);
      expect(isValidSQLiteUrl('mysql://localhost:3306/db')).toBe(false);
      expect(isValidSQLiteUrl('')).toBe(false);
      expect(isValidSQLiteUrl('./dev.db')).toBe(false);
    });
  });
});
