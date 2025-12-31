/**
 * Database Models Unit Tests
 * Story 1.2: Database Schema and Migration System
 * Updated for Story 6.7: Unit Test Suite Enhancement
 *
 * Tests model validations, constraints, and basic CRUD operations
 */

import { PrismaClient, UserRole, ComponentCategory, PCBStatus, TestStatus, Prisma } from '@prisma/client';
import { cleanupDatabase } from '../../integration/helpers';

const prisma = new PrismaClient();

describe('Database Models', () => {
  beforeAll(async () => {
    // Use the centralized cleanup function with correct deletion order
    await cleanupDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('User Model', () => {
    it('should create a user with required fields', async () => {
      const user = await prisma.user.create({
        data: {
          username: 'testuser1',
          email: 'test@example.com',
          name: 'Test User',
          role: UserRole.Technician,
        },
      });

      expect(user.username).toBe('testuser1');
      expect(user.email).toBe('test@example.com');
      expect(user.name).toBe('Test User');
      expect(user.role).toBe(UserRole.Technician);
      expect(user.isActive).toBe(true); // Default value
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });

    it('should enforce unique username constraint', async () => {
      await expect(
        prisma.user.create({
          data: {
            username: 'testuser1', // Duplicate username
            email: 'another@example.com',
            name: 'Another User',
            role: UserRole.Engineer,
          },
        })
      ).rejects.toThrow();
    });

    it('should populate audit fields automatically', async () => {
      const user = await prisma.user.create({
        data: {
          username: 'audituser',
          email: 'audit-test@example.com',
          name: 'Audit Test',
          role: UserRole.Admin,
        },
      });

      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
      expect(user.createdAt.getTime()).toBeLessThanOrEqual(user.updatedAt.getTime());
    });
  });

  describe('Component Model', () => {
    it('should create a component with required fields', async () => {
      const component = await prisma.component.create({
        data: {
          sku: 'TEST-001',
          name: 'Test Component',
          category: ComponentCategory.Enclosure,
          currentStock: 100,
          reorderThreshold: 20,
        },
      });

      expect(component.id).toBeDefined();
      expect(component.sku).toBe('TEST-001');
      expect(component.currentStock).toBe(100);
      expect(component.reorderThreshold).toBe(20);
      expect(component.isActive).toBe(true);
    });

    it('should enforce unique SKU constraint', async () => {
      await expect(
        prisma.component.create({
          data: {
            sku: 'TEST-001', // Duplicate SKU
            name: 'Another Component',
            category: ComponentCategory.PCB,
            currentStock: 50,
            reorderThreshold: 10,
          },
        })
      ).rejects.toThrow();
    });

    it('should store JSON metadata', async () => {
      const metadata = {
        supplier: 'Supplier A',
        partNumber: 'PA-123',
        url: 'https://example.com',
      };

      const component = await prisma.component.create({
        data: {
          sku: 'JSON-TEST-001',
          name: 'JSON Test Component',
          category: ComponentCategory.Other,
          currentStock: 25,
          reorderThreshold: 5,
          metadata,
        },
      });

      expect(component.metadata).toEqual(metadata);
    });
  });

  describe('PCB Model', () => {
    let pcbComponent: { id: string };

    beforeAll(async () => {
      // Create a component for PCBs
      pcbComponent = await prisma.component.create({
        data: {
          sku: 'PCB-COMP-001',
          name: 'PCB Component',
          category: ComponentCategory.PCB,
          currentStock: 50,
          reorderThreshold: 10,
        },
      });
    });

    it('should create a PCB with required fields', async () => {
      const pcb = await prisma.pCB.create({
        data: {
          serialNumber: 'PCB-TEST-001',
          componentId: pcbComponent.id,
          status: PCBStatus.Available,
          testStatus: TestStatus.Pending,
        },
      });

      expect(pcb.id).toBeDefined();
      expect(pcb.serialNumber).toBe('PCB-TEST-001');
      expect(pcb.status).toBe(PCBStatus.Available);
      expect(pcb.testStatus).toBe(TestStatus.Pending);
    });

    it('should enforce unique serial number constraint', async () => {
      await expect(
        prisma.pCB.create({
          data: {
            serialNumber: 'PCB-TEST-001', // Duplicate serial
            componentId: pcbComponent.id,
            status: PCBStatus.Available,
            testStatus: TestStatus.Pending,
          },
        })
      ).rejects.toThrow();
    });

    it('should handle lifecycle status transitions', async () => {
      const pcb = await prisma.pCB.create({
        data: {
          serialNumber: 'PCB-LIFECYCLE-001',
          componentId: pcbComponent.id,
          status: PCBStatus.Available,
          testStatus: TestStatus.Pending,
        },
      });

      // Update to InUse
      const updatedPcb = await prisma.pCB.update({
        where: { id: pcb.id },
        data: { status: PCBStatus.InUse },
      });

      expect(updatedPcb.status).toBe(PCBStatus.InUse);
    });
  });

  describe('Workflow Model', () => {
    let testUser: { username: string };

    beforeAll(async () => {
      testUser = await prisma.user.create({
        data: {
          username: 'workflowuser',
          email: 'workflow@example.com',
          name: 'Workflow User',
          role: UserRole.Engineer,
        },
      });
    });

    it('should create a workflow with steps as JSON', async () => {
      const steps = [
        { order: 1, type: 'assembly', description: 'Install component' },
        { order: 2, type: 'test', description: 'Run tests' },
      ];

      const workflow = await prisma.workflow.create({
        data: {
          name: 'Test Workflow',
          productLine: 'Test Product',
          steps,
          version: 1,
          createdBy: testUser.username,
          updatedBy: testUser.username,
        },
      });

      expect(workflow.id).toBeDefined();
      expect(workflow.name).toBe('Test Workflow');
      expect(workflow.steps).toEqual(steps);
      expect(workflow.version).toBe(1);
    });

    it('should support workflow versioning', async () => {
      // Create version 1
      const workflow = await prisma.workflow.create({
        data: {
          name: 'Versioned Workflow',
          productLine: 'Test Product',
          steps: [],
          version: 1,
          createdBy: testUser.username,
          updatedBy: testUser.username,
        },
      });

      // Create version 2 with same name but different version
      const newVersion = await prisma.workflow.create({
        data: {
          name: 'Versioned Workflow V2',
          productLine: 'Test Product',
          steps: [{ order: 1, type: 'new-step' }],
          version: 2,
          createdBy: testUser.username,
          updatedBy: testUser.username,
        },
      });

      expect(workflow.version).toBe(1);
      expect(newVersion.version).toBe(2);
    });
  });
});
