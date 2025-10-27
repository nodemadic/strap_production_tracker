/**
 * Jest Global Teardown
 * Runs once after all test suites complete
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function globalTeardown() {
  console.log('\n🧹 Jest Global Teardown: Cleaning up...\n');

  try {
    await prisma.$connect();

    // Optional: Clean up test database after all tests
    // Uncomment if you want to leave database clean after test run
    // await cleanupDatabase();

    await prisma.$disconnect();
    console.log('✅ Database connection closed');
  } catch (error) {
    console.error('❌ Global teardown failed:', error);
    throw error;
  }
}
