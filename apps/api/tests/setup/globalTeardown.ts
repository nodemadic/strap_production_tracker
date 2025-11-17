/**
 * Jest Global Teardown
 * Runs once after all test suites complete
 */

import { PrismaClient } from '@prisma/client';
import { redisClient } from '../../src/utils/redis';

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

    // Disconnect Redis to prevent hanging
    try {
      if (redisClient.isOpen) {
        await redisClient.disconnect();
        console.log('✅ Redis connection closed');
      }
    } catch (error) {
      console.error('⚠️  Error disconnecting Redis:', error);
    }
  } catch (error) {
    console.error('❌ Global teardown failed:', error);
    throw error;
  }
}
