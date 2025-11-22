/**
 * Jest Global Teardown
 * Runs once after all test suites complete
 */

import { PrismaClient } from '@prisma/client';
import { redisClient } from '../../src/utils/redis';

const prisma = new PrismaClient();

/**
 * Cleanup test database - FK-aware deletion
 */
async function cleanupDatabase(): Promise<void> {
  try {
    // Disable FK checks for faster deletion (PostgreSQL)
    await prisma.$executeRaw`SET session_replication_role = 'replica';`;

    // Delete in FK dependency order (children first)
    await prisma.auditLog.deleteMany({});
    await prisma.inventorySnapshot.deleteMany({});
    await prisma.inventoryAdjustment.deleteMany({});
    await prisma.componentCompatibility.deleteMany({});
    await prisma.workflowValidation.deleteMany({});

    // Strap must be deleted before PCB due to circular reference
    await prisma.strap.deleteMany({});
    await prisma.pCB.deleteMany({});

    await prisma.order.deleteMany({});
    await prisma.workflow.deleteMany({});
    await prisma.component.deleteMany({});
    await prisma.user.deleteMany({});

    // Re-enable FK checks
    await prisma.$executeRaw`SET session_replication_role = 'origin';`;

    console.log('✅ Test database cleaned');
  } catch (error) {
    console.error('⚠️  Database cleanup failed:', error);
    // Re-enable FK checks even on error
    await prisma.$executeRaw`SET session_replication_role = 'origin';`;
  }
}

export default async function globalTeardown() {
  console.log('\n🧹 Jest Global Teardown: Cleaning up...\n');

  try {
    await prisma.$connect();

    // Clean up test database after all tests to ensure fresh state for next run
    await cleanupDatabase();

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
