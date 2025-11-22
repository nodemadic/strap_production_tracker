/**
 * Unit tests for Workflow Test Data Generation Service
 * Story 3.4: Workflow Validation and Testing
 * AC #3: Test data generation for workflow simulation
 */

import { WorkflowTestDataService } from '../../../src/services/workflow-test-data.service';
import { prisma } from '../../../src/utils/prisma';
import { AppError } from '../../../src/utils/errors';

// Define types locally for testing (avoiding module resolution issues)
interface TestDataRequest {
  scenario: 'normal' | 'edge-case' | 'error';
  parameters?: Record<string, any>;
}

// Mock Prisma
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    workflow: {
      findUnique: jest.fn(),
    },
    component: {
      findMany: jest.fn(),
    },
  },
}));

// Mock logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
  },
}));

describe('WorkflowTestDataService', () => {
  let service: WorkflowTestDataService;
  const mockPrisma = prisma as any;

  beforeEach(() => {
    service = new WorkflowTestDataService();
    jest.clearAllMocks();
  });

  describe('generateTestData', () => {
    const workflowId = 'workflow-123';
    const mockWorkflow = {
      id: workflowId,
      name: 'Test Workflow',
      productLine: 'Respiration',
      steps: [
        {
          id: 'step-1',
          order: 0,
          name: 'Cut Fiber',
          type: 'ResourceConsumption',
          requiredComponents: [
            { componentId: 'comp-1', quantity: 5, consumeOnComplete: true },
          ],
          conditionalComponents: [],
          estimatedDuration: 60,
        },
        {
          id: 'step-2',
          order: 1,
          name: 'Attach Enclosure',
          type: 'Manual',
          requiredComponents: [
            { componentId: 'comp-2', quantity: 2, consumeOnComplete: true },
          ],
          conditionalComponents: [
            {
              componentId: 'comp-3',
              quantity: 1,
              condition: 'hasReinforcement',
              consumeOnComplete: true,
            },
          ],
          estimatedDuration: 120,
        },
      ],
    };

    const mockComponents = [
      {
        id: 'comp-1',
        sku: 'FIB-001',
        name: 'Fiber Optic Cable',
        currentStock: 500,
      },
      {
        id: 'comp-2',
        sku: 'ENC-001',
        name: 'Plastic Enclosure',
        currentStock: 200,
      },
      {
        id: 'comp-3',
        sku: 'REI-001',
        name: 'Reinforcement Material',
        currentStock: 150,
      },
    ];

    beforeEach(() => {
      mockPrisma.workflow.findUnique.mockResolvedValue(mockWorkflow as any);
      mockPrisma.component.findMany.mockResolvedValue(mockComponents as any);
    });

    it('should throw error if workflow not found', async () => {
      mockPrisma.workflow.findUnique.mockResolvedValue(null);

      const request: TestDataRequest = { scenario: 'normal' };

      await expect(
        service.generateTestData('non-existent', request)
      ).rejects.toThrow(new AppError('Workflow not found', 404));
    });

    describe('normal scenario', () => {
      it('should generate sufficient stock for all components', async () => {
        const request: TestDataRequest = { scenario: 'normal' };

        const result = await service.generateTestData(workflowId, request);

        expect(result.components).toHaveLength(3);
        result.components.forEach((comp) => {
          expect(comp.currentStock).toBeGreaterThanOrEqual(500);
        });
      });

      it('should generate test strap with normal parameters', async () => {
        const request: TestDataRequest = { scenario: 'normal' };

        const result = await service.generateTestData(workflowId, request);

        expect(result.strap).toBeDefined();
        expect(result.strap.uid).toContain('TEST-NORMAL');
        expect(result.strap.productLine).toBe('Respiration');
        expect(result.parameters.quantity).toBe(1);
        expect(result.parameters.length).toBe(3.0);
        expect(result.parameters.hasReinforcement).toBe(true);
      });

      it('should include custom parameters', async () => {
        const request: TestDataRequest = {
          scenario: 'normal',
          parameters: { customParam: 'customValue', quantity: 5 },
        };

        const result = await service.generateTestData(workflowId, request);

        expect(result.parameters.customParam).toBe('customValue');
        expect(result.parameters.quantity).toBe(5); // Custom overrides default
      });
    });

    describe('edge-case scenario', () => {
      it('should generate low stock levels', async () => {
        const request: TestDataRequest = { scenario: 'edge-case' };

        const result = await service.generateTestData(workflowId, request);

        expect(result.components).toHaveLength(3);
        result.components.forEach((comp) => {
          // Should be 10% of real stock or at least 10
          expect(comp.currentStock).toBeLessThanOrEqual(50);
          expect(comp.currentStock).toBeGreaterThanOrEqual(10);
        });
      });

      it('should generate edge case parameters', async () => {
        const request: TestDataRequest = { scenario: 'edge-case' };

        const result = await service.generateTestData(workflowId, request);

        expect(result.parameters.quantity).toBe(100); // Large batch
        expect(result.parameters.length).toBe(0.5); // Minimum length
        expect(result.parameters.hasReinforcement).toBe(false);
      });
    });

    describe('error scenario', () => {
      it('should generate insufficient stock', async () => {
        const request: TestDataRequest = { scenario: 'error' };

        const result = await service.generateTestData(workflowId, request);

        expect(result.components).toHaveLength(3);
        result.components.forEach((comp) => {
          expect(comp.currentStock).toBeLessThan(3);
        });
      });

      it('should generate invalid parameters', async () => {
        const request: TestDataRequest = { scenario: 'error' };

        const result = await service.generateTestData(workflowId, request);

        expect(result.parameters.quantity).toBe(-1); // Invalid
        expect(result.parameters.length).toBe(0); // Invalid
      });
    });

    it('should fetch all required and conditional components', async () => {
      const request: TestDataRequest = { scenario: 'normal' };

      await service.generateTestData(workflowId, request);

      expect(mockPrisma.component.findMany).toHaveBeenCalledWith({
        where: {
          id: {
            in: expect.arrayContaining(['comp-1', 'comp-2', 'comp-3']),
          },
        },
        select: {
          id: true,
          sku: true,
          name: true,
          currentStock: true,
        },
      });
    });

    it('should generate unique test strap UIDs', async () => {
      const request: TestDataRequest = { scenario: 'normal' };

      const result1 = await service.generateTestData(workflowId, request);
      const result2 = await service.generateTestData(workflowId, request);

      expect(result1.strap.uid).not.toBe(result2.strap.uid);
    });
  });

  describe('generateComponentTestData', () => {
    const mockComponents = [
      {
        id: 'comp-1',
        sku: 'FIB-001',
        name: 'Fiber Optic Cable',
        currentStock: 500,
      },
      {
        id: 'comp-2',
        sku: 'ENC-001',
        name: 'Plastic Enclosure',
        currentStock: 200,
      },
    ];

    beforeEach(() => {
      mockPrisma.component.findMany.mockResolvedValue(mockComponents as any);
    });

    it('should generate test data for specific components - normal', async () => {
      const result = await service.generateComponentTestData(
        ['comp-1', 'comp-2'],
        'normal'
      );

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('comp-1');
      expect(result[0].currentStock).toBeGreaterThanOrEqual(500);
      expect(result[1].id).toBe('comp-2');
      expect(result[1].currentStock).toBeGreaterThanOrEqual(200);
    });

    it('should generate test data for specific components - edge-case', async () => {
      const result = await service.generateComponentTestData(
        ['comp-1', 'comp-2'],
        'edge-case'
      );

      expect(result).toHaveLength(2);
      result.forEach((comp) => {
        expect(comp.currentStock).toBeLessThanOrEqual(50);
      });
    });

    it('should generate test data for specific components - error', async () => {
      const result = await service.generateComponentTestData(
        ['comp-1', 'comp-2'],
        'error'
      );

      expect(result).toHaveLength(2);
      result.forEach((comp) => {
        expect(comp.currentStock).toBeLessThan(3);
      });
    });

    it('should preserve component metadata', async () => {
      const result = await service.generateComponentTestData(
        ['comp-1'],
        'normal'
      );

      expect(result[0].id).toBe('comp-1');
      expect(result[0].sku).toBe('FIB-001');
      expect(result[0].name).toBe('Fiber Optic Cable');
    });
  });
});
