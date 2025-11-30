/**
 * Database Cleanup Utility for Test Isolation
 *
 * Provides FK-aware database reset functionality to ensure test isolation.
 * Deletes all test data in correct order to avoid foreign key constraint violations.
 *
 * Usage:
 *   import { cleanupDatabase } from '../utils/database-cleanup';
 *
 *   afterEach(async () => {
 *     await cleanupDatabase();
 *   });
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Truncate all tables in FK-safe order
 * Deletes in reverse dependency order (children before parents)
 */
export async function cleanupDatabase(): Promise<void> {
  try {
    // Disable FK checks for faster deletion (PostgreSQL)
    // Note: This is safe in test environment only
    await prisma.$executeRaw`SET session_replication_role = 'replica';`;

    // Delete in FK dependency order (children first)
    // Use try-catch for each table in case it doesn't exist
    await safeDelete(() => prisma.auditLog.deleteMany({}));
    await safeDelete(() => prisma.inventorySnapshot.deleteMany({}));
    await safeDelete(() => prisma.inventoryAdjustment.deleteMany({}));
    await safeDelete(() => prisma.componentCompatibility.deleteMany({}));
    await safeDelete(() => prisma.workflowValidation.deleteMany({}));
    await safeDelete(() => prisma.standingInventoryAdjustment.deleteMany({}));
    await safeDelete(() => prisma.standingInventory.deleteMany({}));
    await safeDelete(() => prisma.savedSearch.deleteMany({}));

    // FinishedStrap depends on Strap, delete first
    await safeDelete(() => prisma.finishedStrap.deleteMany({}));

    // Strap must be deleted before PCB due to circular reference
    await safeDelete(() => prisma.strap.deleteMany({}));
    await safeDelete(() => prisma.pCB.deleteMany({}));

    await safeDelete(() => prisma.order.deleteMany({}));
    await safeDelete(() => prisma.workflow.deleteMany({}));
    await safeDelete(() => prisma.productLine.deleteMany({})); // Story 5.4: Product Line cleanup
    await safeDelete(() => prisma.component.deleteMany({}));
    await safeDelete(() => prisma.user.deleteMany({}));

    // Re-enable FK checks
    await prisma.$executeRaw`SET session_replication_role = 'origin';`;
  } catch (error) {
    console.error('Database cleanup failed:', error);
    // Re-enable FK checks even on error
    await prisma.$executeRaw`SET session_replication_role = 'origin';`;
    throw error;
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
    if (!error.message?.includes('does not exist')) {
      throw error;
    }
  }
}

/**
 * Cleanup specific test data by prefix
 * Useful for cleaning up only test-specific data
 *
 * @param prefix - SKU/UID prefix for test data (e.g., 'TEST-')
 */
export async function cleanupTestDataByPrefix(prefix: string): Promise<void> {
  try {
    // Delete in FK dependency order
    await prisma.standingInventoryAdjustment.deleteMany({
      where: {
        inventory: { productLine: { startsWith: prefix } },
      },
    });

    await prisma.standingInventory.deleteMany({
      where: { productLine: { startsWith: prefix } },
    });

    await prisma.inventoryAdjustment.deleteMany({
      where: {
        OR: [
          { component: { sku: { startsWith: prefix } } },
          { relatedStrap: { uid: { startsWith: prefix } } },
        ],
      },
    });

    await prisma.componentCompatibility.deleteMany({
      where: {
        OR: [
          { componentA: { sku: { startsWith: prefix } } },
          { componentB: { sku: { startsWith: prefix } } },
        ],
      },
    });

    await prisma.workflowValidation.deleteMany({
      where: {
        workflow: { name: { startsWith: prefix } },
      },
    });

    await prisma.strap.deleteMany({
      where: { uid: { startsWith: prefix } },
    });

    await prisma.pCB.deleteMany({
      where: {
        OR: [
          { serialNumber: { startsWith: prefix } },
          { component: { sku: { startsWith: prefix } } },
        ],
      },
    });

    await prisma.order.deleteMany({
      where: { orderNumber: { startsWith: prefix } },
    });

    await prisma.workflow.deleteMany({
      where: { name: { startsWith: prefix } },
    });

    await prisma.component.deleteMany({
      where: { sku: { startsWith: prefix } },
    });

    await prisma.user.deleteMany({
      where: { email: { contains: prefix.toLowerCase() } },
    });
  } catch (error) {
    console.error(`Cleanup failed for prefix "${prefix}":`, error);
    throw error;
  }
}

/**
 * Cleanup specific test users and their related data
 * Ensures all FK-dependent records are deleted first
 *
 * @param userIds - Array of user IDs to delete
 */
export async function cleanupTestUsers(userIds: string[]): Promise<void> {
  if (userIds.length === 0) return;

  try {
    // Delete in FK dependency order
    await prisma.auditLog.deleteMany({
      where: { userId: { in: userIds } },
    });

    await prisma.inventorySnapshot.deleteMany({
      where: { createdBy: { in: userIds } },
    });

    await prisma.inventoryAdjustment.deleteMany({
      where: { performedBy: { in: userIds } },
    });

    await prisma.componentCompatibility.deleteMany({
      where: { createdBy: { in: userIds } },
    });

    await prisma.workflowValidation.deleteMany({
      where: { performedBy: { in: userIds } },
    });

    await prisma.strap.deleteMany({
      where: {
        OR: [
          { createdBy: { in: userIds } },
          { completedBy: { in: userIds } },
          { assignedTo: { in: userIds } },
        ],
      },
    });

    await prisma.pCB.deleteMany({
      where: {
        OR: [
          { createdBy: { in: userIds } },
          { updatedBy: { in: userIds } },
          { flashedBy: { in: userIds } },
          { testedBy: { in: userIds } },
        ],
      },
    });

    await prisma.order.deleteMany({
      where: {
        OR: [
          { createdBy: { in: userIds } },
          { updatedBy: { in: userIds } },
        ],
      },
    });

    await prisma.workflow.deleteMany({
      where: {
        OR: [
          { createdBy: { in: userIds } },
          { updatedBy: { in: userIds } },
        ],
      },
    });

    await prisma.component.deleteMany({
      where: {
        OR: [
          { createdBy: { in: userIds } },
          { updatedBy: { in: userIds } },
        ],
      },
    });

    await prisma.user.deleteMany({
      where: { id: { in: userIds } },
    });
  } catch (error) {
    console.error('User cleanup failed:', error);
    throw error;
  }
}

/**
 * Reset database sequences (PostgreSQL only)
 * Useful after complete database wipe
 */
export async function resetSequences(): Promise<void> {
  // Note: Our schema uses UUIDs, not sequences
  // This function is a placeholder for potential future integer IDs
  // PostgreSQL UUID generation doesn't use sequences
}

export default {
  cleanupDatabase,
  cleanupTestDataByPrefix,
  cleanupTestUsers,
  resetSequences,
};
