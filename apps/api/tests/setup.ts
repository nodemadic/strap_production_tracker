/**
 * Jest Test Setup
 * Story 1.2: Database Schema and Migration System
 * Story 1.3: Authentication System Tests
 * Story 6.0.3: Removed Redis references (Cognito-only auth)
 */

// Configure test environment variables BEFORE any imports
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-jest';
process.env.JWT_EXPIRY = '15m';
process.env.REFRESH_TOKEN_EXPIRY = '7d';
process.env.AUTH_PROVIDER = 'cognito';
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/strap_tracker_test';

// Cognito test configuration (mocked in tests)
process.env.COGNITO_USER_POOL_ID = 'us-east-1_test';
process.env.COGNITO_CLIENT_ID = 'test-client-id';
process.env.COGNITO_REGION = 'us-east-1';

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
});

export { prisma };
