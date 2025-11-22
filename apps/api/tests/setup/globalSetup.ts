/**
 * Jest Global Setup
 * Runs once before all test suites
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Cleanup test database - FK-aware deletion
 * Ensures clean state before tests begin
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

    console.log('✅ Test database cleaned - fresh state ready');
  } catch (error) {
    console.error('⚠️  Database cleanup failed:', error);
    // Re-enable FK checks even on error
    await prisma.$executeRaw`SET session_replication_role = 'origin';`;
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
