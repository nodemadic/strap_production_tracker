/**
 * Database Models Unit Tests
 * Story 1.2: Database Schema and Migration System
 *
 * Tests model validations, constraints, and basic CRUD operations
 */

import { PrismaClient, UserRole, ComponentCategory, PCBStatus, TestStatus, Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

describe('Database Models', () => {
  beforeAll(async () => {
    // Clean up test data before running tests
    await prisma.inventoryAdjustment.deleteMany();
    await prisma.strap.deleteMany();
    await prisma.pCB.deleteMany();
    await prisma.order.deleteMany();
    await prisma.workflow.deleteMany();
    await prisma.componentCompatibility.deleteMany();
    await prisma.component.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('User Model', () => {
    it('should create a user with required fields', async () => {
      const passwordHash = await bcrypt.hash('testpassword', 10);

      const user = await prisma.user.create({
        data: {
          email: 'test@example.com',
          name: 'Test User',
          passwordHash,
          role: UserRole.Technician,
        },
      });

      expect(user.id).toBeDefined();
      expect(user.email).toBe('test@example.com');
      expect(user.name).toBe('Test User');
      expect(user.role).toBe(UserRole.Technician);
      expect(user.isActive).toBe(true); // Default value
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user.updatedAt).toBeInstanceOf(Date);
    });

    it('should enforce unique email constraint', async () => {
      const passwordHash = await bcrypt.hash('testpassword', 10);

      await expect(
        prisma.user.create({
          data: {
            email: 'test@example.com', // Duplicate email
            name: 'Another User',
            passwordHash,
            role: UserRole.Engineer,
          },
        })
      ).rejects.toThrow();
    });

    it('should populate audit fields automatically', async () => {
      const passwordHash = await bcrypt.hash('testpassword', 10);

      const user = await prisma.user.create({
        data: {
          email: 'audit-test@example.com',
          name: 'Audit Test',
          passwordHash,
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
      expect(component.currentStock.toNumber()).toBe(100);
      expect(component.reorderThreshold.toNumber()).toBe(20);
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

    it('should store JSONB compatibility rules', async () => {
      const compatibilityRules = {
        compatible_with: ['ENC-001', 'ENC-002'],
        incompatible_with: ['PCB-LEGACY'],
      };

      const component = await prisma.component.create({
        data: {
          sku: 'TEST-JSONB-001',
          name: 'JSONB Test Component',
          category: ComponentCategory.Fiber,
          currentStock: 50,
          reorderThreshold: 10,
          compatibilityRules,
        },
      });

      expect(component.compatibilityRules).toEqual(compatibilityRules);
    });
  });

  describe('PCB Model', () => {
    let testComponent: any;

    beforeAll(async () => {
      testComponent = await prisma.component.findFirst({
        where: { sku: 'TEST-001' },
      });
    });

    it('should create a PCB with 6-digit serial number', async () => {
      const pcb = await prisma.pCB.create({
        data: {
          serialNumber: '000001',
          componentId: testComponent.id,
          status: PCBStatus.Unflashed,
          testStatus: TestStatus.Pending,
          history: [],
        },
      });

      expect(pcb.id).toBeDefined();
      expect(pcb.serialNumber).toBe('000001');
      expect(pcb.serialNumber).toHaveLength(6);
      expect(pcb.status).toBe(PCBStatus.Unflashed);
      expect(pcb.testStatus).toBe(TestStatus.Pending);
    });

    it('should enforce 6-digit serial number format', async () => {
      // Test with invalid format (5 digits)
      await expect(
        prisma.pCB.create({
          data: {
            serialNumber: '00001', // Only 5 digits
            componentId: testComponent.id,
            status: PCBStatus.Unflashed,
            testStatus: TestStatus.Pending,
            history: [],
          },
        })
      ).rejects.toThrow();

      // Test with invalid format (7 digits)
      await expect(
        prisma.pCB.create({
          data: {
            serialNumber: '0000001', // 7 digits
            componentId: testComponent.id,
            status: PCBStatus.Unflashed,
            testStatus: TestStatus.Pending,
            history: [],
          },
        })
      ).rejects.toThrow();

      // Test with non-numeric characters
      await expect(
        prisma.pCB.create({
          data: {
            serialNumber: 'ABC001', // Contains letters
            componentId: testComponent.id,
            status: PCBStatus.Unflashed,
            testStatus: TestStatus.Pending,
            history: [],
          },
        })
      ).rejects.toThrow();
    });

    it('should enforce unique serial number constraint', async () => {
      await expect(
        prisma.pCB.create({
          data: {
            serialNumber: '000001', // Duplicate serial
            componentId: testComponent.id,
            status: PCBStatus.Unflashed,
            testStatus: TestStatus.Pending,
            history: [],
          },
        })
      ).rejects.toThrow();
    });

    it('should store JSONB history', async () => {
      const history = [
        { timestamp: new Date().toISOString(), event: 'Created', user: 'test' },
        { timestamp: new Date().toISOString(), event: 'Flashed', user: 'test' },
      ];

      const pcb = await prisma.pCB.create({
        data: {
          serialNumber: '000002',
          componentId: testComponent.id,
          status: PCBStatus.Flashed,
          testStatus: TestStatus.Pass,
          history,
        },
      });

      expect(pcb.history).toEqual(history);
    });
  });

  describe('Workflow Model', () => {
    it('should create a workflow with JSONB steps', async () => {
      const steps = [
        {
          stepNumber: 1,
          name: 'PCB Assignment',
          description: 'Assign PCB',
          requiredRole: 'Technician',
          estimatedDuration: 300,
        },
        {
          stepNumber: 2,
          name: 'Testing',
          description: 'Test PCB',
          requiredRole: 'Engineer',
          estimatedDuration: 600,
        },
      ];

      const workflow = await prisma.workflow.create({
        data: {
          name: 'Test Workflow',
          version: 1,
          productLine: 'TestLine',
          steps,
          isActive: true,
          isDefault: false,
        },
      });

      expect(workflow.id).toBeDefined();
      expect(workflow.name).toBe('Test Workflow');
      expect(workflow.version).toBe(1);
      expect(workflow.steps).toEqual(steps);
    });

    it('should enforce unique name+version constraint', async () => {
      await expect(
        prisma.workflow.create({
          data: {
            name: 'Test Workflow',
            version: 1, // Duplicate name+version
            productLine: 'TestLine',
            steps: [],
            isActive: true,
            isDefault: false,
          },
        })
      ).rejects.toThrow();
    });

    it('should allow same name with different version', async () => {
      const workflow = await prisma.workflow.create({
        data: {
          name: 'Test Workflow',
          version: 2, // Different version
          productLine: 'TestLine',
          steps: [],
          isActive: true,
          isDefault: false,
        },
      });

      expect(workflow.version).toBe(2);
    });
  });

  describe('Foreign Key Constraints', () => {
    it('should enforce foreign key constraint on PCB.componentId', async () => {
      await expect(
        prisma.pCB.create({
          data: {
            serialNumber: '999999',
            componentId: '00000000-0000-0000-0000-000000000000', // Non-existent component
            status: PCBStatus.Unflashed,
            testStatus: TestStatus.Pending,
            history: [],
          },
        })
      ).rejects.toThrow();
    });
  });

  describe('Audit Fields', () => {
    it('should auto-populate createdAt and updatedAt', async () => {
      const beforeCreate = new Date();

      const component = await prisma.component.create({
        data: {
          sku: 'AUDIT-TEST-001',
          name: 'Audit Test',
          category: ComponentCategory.Other,
          currentStock: 10,
          reorderThreshold: 5,
        },
      });

      const afterCreate = new Date();

      expect(component.createdAt).toBeInstanceOf(Date);
      expect(component.updatedAt).toBeInstanceOf(Date);
      expect(component.createdAt.getTime()).toBeGreaterThanOrEqual(beforeCreate.getTime());
      expect(component.createdAt.getTime()).toBeLessThanOrEqual(afterCreate.getTime());
    });
  });
});
