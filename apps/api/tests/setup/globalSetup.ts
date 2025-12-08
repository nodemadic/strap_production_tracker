/**
 * Jest Global Setup
 * Runs once before all test suites
 * Story 6.6.5: Updated for SQLite compatibility
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Cleanup test database - FK-aware deletion
 * Ensures clean state before tests begin
 * Story 6.6.5: SQLite-compatible (no session_replication_role)
 */
async function cleanupDatabase(): Promise<void> {
  try {
    // SQLite uses PRAGMA foreign_keys = OFF for FK bypass
    // However, Prisma handles FKs at application level, so we delete in correct order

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

    console.log('✅ Test database cleaned - fresh state ready');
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

export default async function globalSetup() {
  console.log('\n🧪 Jest Global Setup: Initializing test database...\n');

  try {
    // Ensure database connection is working
    await prisma.$connect();
    console.log('✅ Database connection established (SQLite)');

    // Clean database before tests to ensure fresh state
    // This prevents failures from previous test run artifacts
    await cleanupDatabase();

    // Run migrations if needed (ensures schema is up to date)
    // Note: Migrations should already be applied in Docker startup
    // This is just a connection test

    await prisma.$disconnect();
  } catch (error) {
    console.error('❌ Global setup failed:', error);
    throw error;
  }
}
