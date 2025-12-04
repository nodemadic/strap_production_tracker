/**
 * Jest Global Teardown
 * Runs once after all test suites complete
 * Story 6.0.3: Removed Redis references (Cognito-only auth)
 * Story 6.0.6: Updated for SQLite compatibility
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Cleanup test database - FK-aware deletion
 * SQLite-compatible
 */
async function cleanupDatabase(): Promise<void> {
  try {
    // SQLite: Disable FK checks
    await prisma.$executeRawUnsafe('PRAGMA foreign_keys = OFF;');

    // Delete in FK dependency order (children first)
    await prisma.standingInventoryAdjustment.deleteMany({});
    await prisma.standingInventory.deleteMany({});
    await prisma.finishedStrap.deleteMany({});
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

    // SQLite: Re-enable FK checks
    await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON;');

    console.log('✅ Test database cleaned');
  } catch (error) {
    console.error('⚠️  Database cleanup failed:', error);
    // Re-enable FK checks even on error
    await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON;');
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
  } catch (error) {
    console.error('❌ Global teardown failed:', error);
    throw error;
  }
}
