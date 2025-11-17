/**
 * Jest Test Setup
 * Story 1.2: Database Schema and Migration System
 * Story 1.3: Authentication System Tests
 */

// Configure test environment variables BEFORE any imports
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-jest';
process.env.JWT_EXPIRY = '15m';
process.env.REFRESH_TOKEN_EXPIRY = '7d';
process.env.AUTH_PROVIDER = 'local';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/strap_tracker_test';
process.env.REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// Use Prisma singleton from utils to prevent connection pool exhaustion
import { prisma } from '../src/utils/prisma';
import { redisClient } from '../src/utils/redis';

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

  // Disconnect Redis to prevent hanging
  try {
    if (redisClient.isOpen) {
      await redisClient.disconnect();
    }
  } catch (error) {
    console.error('Error disconnecting Redis:', error);
  }
});

export { prisma };
