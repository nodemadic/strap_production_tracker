/**
 * Jest Global Setup
 * Runs once before all test suites
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Cleanup test database - FK-aware deletion
 * Ensures clean state before tests begin
 * SQLite-compatible (no FK disable needed - uses deleteMany in order)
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

    console.log('✅ Test database cleaned - fresh state ready');
  } catch (error) {
    console.error('⚠️  Database cleanup failed:', error);
    // Re-enable FK checks even on error
    await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON;');
  }
}

export default async function globalSetup() {
  console.log('\n🧪 Jest Global Setup: Initializing test database...\n');

  try {
    // Ensure database connection is working
    await prisma.$connect();
    console.log('✅ Database connection established');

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
