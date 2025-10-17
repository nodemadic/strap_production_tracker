/**
 * Jest Test Setup
 * Story 1.2: Database Schema and Migration System
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Setup before all tests
beforeAll(async () => {
  // Ensure we're in test environment
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Tests must run in NODE_ENV=test');
  }
});

// Cleanup after all tests
afterAll(async () => {
  await prisma.$disconnect();
});

export { prisma };
