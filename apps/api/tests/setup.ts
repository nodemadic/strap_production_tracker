/**
 * Jest Test Setup
 * Story 1.2: Database Schema and Migration System
 * Story 1.3: Authentication System Tests
 * Story 6.6.5: Updated for SQLite (removed Redis)
 */

// Configure test environment variables BEFORE any imports
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-jest';
process.env.JWT_EXPIRY = '15m';
process.env.REFRESH_TOKEN_EXPIRY = '7d';
process.env.AUTH_PROVIDER = 'local';
// Story 6.6.5: SQLite database URL
process.env.DATABASE_URL = process.env.DATABASE_URL || 'file:./data/test.db';

// Use Prisma singleton from utils to prevent connection pool exhaustion
import { prisma } from '../src/utils/prisma';

// Setup before all tests
beforeAll(async () => {
  // Ensure we're in test environment
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Tests must run in NODE_ENV=test');
  }
});

// Cleanup after all tests
afterAll(async () => {
  // Disconnect Prisma
  await prisma.$disconnect();
  // Note: Redis removed in Story 6.6
});

export { prisma };
