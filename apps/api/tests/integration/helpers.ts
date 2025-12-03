/**
 * Helper functions for integration tests
 */

import { prisma } from '../../src/utils/prisma';
import jwt from 'jsonwebtoken';

/**
 * Clean up database before tests
 * Deletes all records in reverse order of dependencies
 */
export async function cleanupDatabase() {
  // Delete in reverse order of dependencies
  // CRITICAL: Delete child tables before parent tables to avoid foreign key violations
  await prisma.$transaction([
    // Delete tables that reference other tables first
    prisma.auditLog.deleteMany(),
    prisma.inventorySnapshot.deleteMany(),
    prisma.standingInventoryAdjustment.deleteMany(),
    prisma.standingInventory.deleteMany(),
    prisma.inventoryAdjustment.deleteMany(),
    prisma.finishedStrap.deleteMany(), // Must delete before straps (has FK to straps.uid)
    prisma.pCB.deleteMany(), // Must delete before straps (has FK current_strap_id)
    prisma.strap.deleteMany(), // Can delete after finishedStrap and PCB
    prisma.workflowValidation.deleteMany(),
    prisma.workflow.deleteMany(),
    prisma.componentCompatibility.deleteMany(),
    prisma.component.deleteMany(),
    prisma.order.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

/**
 * Create a test user
 * Story 6.0.2: Updated to use cognitoSub instead of passwordHash for Cognito auth
 */
export async function createTestUser(
  email: string = 'test@example.com',
  cognitoSub?: string
) {
  const user = await prisma.user.create({
    data: {
      email,
      cognitoSub: cognitoSub || `cognito-sub-${Date.now()}`,
      name: 'Test User',
      role: 'Technician',
      isActive: true,
    },
  });

  return user;
}

/**
 * Generate a test JWT token
 */
export function generateTestToken(userId: string): string {
  const payload = {
    userId: userId,
    email: 'test@example.com',
    role: 'Technician',
  };

  // Use the same secret as your app (you may need to adjust this)
  const secret = process.env.JWT_SECRET || 'test-secret';

  return jwt.sign(payload, secret, { expiresIn: '1h' });
}

/**
 * Create test workflow
 */
export async function createTestWorkflow(data?: any) {
  return prisma.workflow.create({
    data: {
      name: data?.name || 'Test Workflow',
      version: data?.version || 1,
      description: data?.description || 'Test workflow description',
      steps: data?.steps || [
        {
          type: 'Manual',
          name: 'Step 1',
          order: 0,
          estimatedDuration: 300,
        },
      ],
      productLine: data?.productLine || 'Respiration',
      isActive: true,
      isDefault: false,
      createdBy: data?.createdBy || 'system',
      ...data,
    },
  });
}

/**
 * Create test component
 */
export async function createTestComponent(data?: any) {
  return prisma.component.create({
    data: {
      name: data?.name || 'Test Component',
      sku: data?.sku || 'TEST-001',
      category: data?.category || 'Electronics',
      isSerializable: data?.isSerializable ?? false,
      unitCost: data?.unitCost || 10.00,
      currency: data?.currency || 'USD',
      currentStock: data?.currentStock || 100,
      minStockLevel: data?.minStockLevel || 10,
      maxStockLevel: data?.maxStockLevel || 1000,
      leadTimeDays: data?.leadTimeDays || 7,
      supplierInfo: data?.supplierInfo || {},
      compatibilityRules: data?.compatibilityRules || {},
      createdBy: data?.createdBy || 'system',
      ...data,
    },
  });
}

/**
 * Create test PCB
 */
export async function createTestPCB(componentId: string, data?: any) {
  return prisma.pCB.create({
    data: {
      serialNumber: data?.serialNumber || '000001',
      firmwareVersion: data?.firmwareVersion || '1.0.0',
      componentId,
      status: data?.status || 'Available',
      testStatus: data?.testStatus || 'Pass',
      history: data?.history || [],
      metadata: data?.metadata || {},
      createdBy: data?.createdBy || 'system',
      ...data,
    },
  });
}

/**
 * Create test strap
 */
export async function createTestStrap(workflowId: string, data?: any) {
  return prisma.strap.create({
    data: {
      uid: data?.uid || 'STR-2024-001',
      workflowId,
      workflowVersion: data?.workflowVersion || 1,
      workflowSnapshot: data?.workflowSnapshot || {},
      currentStepIndex: data?.currentStepIndex || 0,
      status: data?.status || 'Queued',
      priority: data?.priority || 'Normal',
      components: data?.components || [],
      stepHistory: data?.stepHistory || [],
      startedAt: data?.startedAt || new Date(),
      createdBy: data?.createdBy || 'system',
      ...data,
    },
  });
}

/**
 * Create test order
 */
export async function createTestOrder(data?: any) {
  return prisma.order.create({
    data: {
      orderNumber: data?.orderNumber || 'ORD-001',
      customerName: data?.customerName || 'Test Customer',
      priority: data?.priority || 'Normal',
      dueDate: data?.dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      status: data?.status || 'Pending',
      items: data?.items || [],
      metadata: data?.metadata || {},
      createdBy: data?.createdBy || 'system',
      ...data,
    },
  });
}

/**
 * Wait for a condition to be true
 */
export async function waitFor(
  condition: () => Promise<boolean>,
  timeout: number = 5000,
  interval: number = 100
): Promise<void> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    if (await condition()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, interval));
  }

  throw new Error('Timeout waiting for condition');
}

/**
 * Setup WebSocket client for testing
 */
export function setupWebSocketClient(port: number = 3001): any {
  const io = require('socket.io-client');
  return io(`http://localhost:${port}`, {
    transports: ['websocket'],
    autoConnect: true,
  });
}

export default {
  cleanupDatabase,
  createTestUser,
  generateTestToken,
  createTestWorkflow,
  createTestComponent,
  createTestPCB,
  createTestStrap,
  createTestOrder,
  waitFor,
  setupWebSocketClient,
};