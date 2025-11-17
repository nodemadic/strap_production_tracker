/**
 * Verification test for database cleanup utility
 * Tests that cleanup works correctly without FK violations
 */

import { cleanupDatabase } from './database-cleanup';
import { prisma } from '../../src/utils/prisma';
import bcrypt from 'bcrypt';

describe('Database Cleanup Utility', () => {
  beforeEach(async () => {
    // Clean before each test for isolation
    await cleanupDatabase();
  });

  afterEach(async () => {
    // Clean up after each test
    await cleanupDatabase();
  });

  it('should clean database without FK constraint violations', async () => {
    // Create test data with FK relationships
    const passwordHash = await bcrypt.hash('test123', 10);

    const user = await prisma.user.create({
      data: {
        email: 'cleanup-test@example.com',
        name: 'Cleanup Test User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    const component = await prisma.component.create({
      data: {
        name: 'Test Component',
        sku: 'CLEANUP-TEST-001',
        category: 'PCB',
        unitOfMeasure: 'ea',
        currentStock: 100,
        reorderThreshold: 10,
        isActive: true,
        createdBy: user.id,
      },
    });

    const workflow = await prisma.workflow.create({
      data: {
        name: 'Test Workflow',
        productLine: 'TEST',
        steps: [],
        description: 'Test workflow for cleanup',
        isActive: true,
        createdBy: user.id,
      },
    });

    // Verify data exists
    const userCount = await prisma.user.count();
    const componentCount = await prisma.component.count();
    const workflowCount = await prisma.workflow.count();

    expect(userCount).toBeGreaterThan(0);
    expect(componentCount).toBeGreaterThan(0);
    expect(workflowCount).toBeGreaterThan(0);

    // Clean database
    await cleanupDatabase();

    // Verify all data is deleted
    const userCountAfter = await prisma.user.count();
    const componentCountAfter = await prisma.component.count();
    const workflowCountAfter = await prisma.workflow.count();

    expect(userCountAfter).toBe(0);
    expect(componentCountAfter).toBe(0);
    expect(workflowCountAfter).toBe(0);
  });

  it('should handle cleanup when database is already empty', async () => {
    // Clean first
    await cleanupDatabase();

    // Clean again - should not throw error
    await expect(cleanupDatabase()).resolves.not.toThrow();

    // Verify still empty
    const userCount = await prisma.user.count();
    expect(userCount).toBe(0);
  });
});
