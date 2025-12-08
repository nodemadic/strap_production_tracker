/**
 * Jest Global Teardown
 * Runs once after all test suites complete
 * Story 6.6.5: Updated for SQLite compatibility (removed Redis and PostgreSQL-specific code)
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Cleanup test database - FK-aware deletion
 * Story 6.6.5: SQLite-compatible (no session_replication_role)
 */
async function cleanupDatabase(): Promise<void> {
  try {
    // Delete in FK dependency order (children first)
    await safeDelete(() => prisma.strapSignOutLog.deleteMany({}));
    await safeDelete(() => prisma.finishedStrap.deleteMany({}));
    await safeDelete(() => prisma.auditLog.deleteMany({}));
    await safeDelete(() => prisma.inventorySnapshot.deleteMany({}));
    await safeDelete(() => prisma.inventoryAdjustment.deleteMany({}));
    await safeDelete(() => prisma.componentCompatibility.deleteMany({}));
    await safeDelete(() => prisma.workflowValidation.deleteMany({}));
    await safeDelete(() => prisma.standingInventoryAdjustment.deleteMany({}));
    await safeDelete(() => prisma.standingInventory.deleteMany({}));
    await safeDelete(() => prisma.savedSearch.deleteMany({}));

    // Strap must be deleted before PCB due to circular reference
    await safeDelete(() => prisma.strap.deleteMany({}));
    await safeDelete(() => prisma.pCB.deleteMany({}));

    await safeDelete(() => prisma.order.deleteMany({}));
    await safeDelete(() => prisma.workflow.deleteMany({}));
    await safeDelete(() => prisma.productLine.deleteMany({}));
    await safeDelete(() => prisma.component.deleteMany({}));
    await safeDelete(() => prisma.user.deleteMany({}));

    console.log('✅ Test database cleaned');
  } catch (error) {
    console.error('⚠️  Database cleanup failed:', error);
  }
}

/**
 * Helper to safely delete from tables that may not exist
 */
async function safeDelete(deleteFn: () => Promise<any>): Promise<void> {
  try {
    await deleteFn();
  } catch (error: any) {
    // Ignore "table does not exist" errors
    if (!error.message?.includes('does not exist') && !error.message?.includes('no such table')) {
      throw error;
    }
  }
}

export default async function globalTeardown() {
  console.log('\n🧹 Jest Global Teardown: Cleaning up...\n');

  try {
    await prisma.$connect();

    // Clean up test database after all tests to ensure fresh state for next run
    await cleanupDatabase();

    await prisma.$disconnect();
    console.log('✅ Database connection closed (SQLite)');

    // Note: Redis removed in Story 6.6 - no longer needed
  } catch (error) {
    console.error('❌ Global teardown failed:', error);
    throw error;
  }
}
