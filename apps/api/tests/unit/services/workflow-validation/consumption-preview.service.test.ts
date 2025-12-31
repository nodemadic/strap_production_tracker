/**
 * Unit Tests for Consumption Preview Service
 * Story 6.7: Unit Test Suite Enhancement - Phase 5 AC 8
 */
import { ConsumptionPreviewService } from '../../../../src/services/workflow-validation/consumption-preview.service';
import { prisma } from '../../../../src/utils/prisma';
import { AppError } from '../../../../src/utils/errors';

// Mock prisma
jest.mock('../../../../src/utils/prisma', () => ({
  prisma: {
    workflow: { findUnique: jest.fn() },
    component: { findMany: jest.fn() },
  },
}));

// Mock FormulaEvaluationService
jest.mock('../../../../src/services/workflow-validation/formula-evaluation.service', () => ({
  FormulaEvaluationService: jest.fn().mockImplementation(() => ({
    resolveQuantity: jest.fn((q) => (typeof q === 'number' ? q : 1)),
    shouldConsumeComponent: jest.fn(() => true),
  })),
}));

describe('ConsumptionPreviewService', () => {
  let service: ConsumptionPreviewService;

  const mockWorkflow = {
    id: 'wf-1',
    name: 'Test Workflow',
    steps: [
      {
        id: 's1',
        name: 'Step 1',
        requiredComponents: [{ componentId: 'comp-1', quantity: 5, consumeOnComplete: true }],
        conditionalComponents: [],
      },
      {
        id: 's2',
        name: 'Step 2',
        requiredComponents: [{ componentId: 'comp-2', quantity: 3, consumeOnComplete: true }],
        conditionalComponents: [{ componentId: 'comp-3', quantity: 2, consumeOnComplete: true, condition: 'size == "Large"' }],
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ConsumptionPreviewService();
    (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
    (prisma.component.findMany as jest.Mock).mockResolvedValue([
      { id: 'comp-1', name: 'Component A', sku: 'SKU-A', currentStock: 100 },
      { id: 'comp-2', name: 'Component B', sku: 'SKU-B', currentStock: 50 },
      { id: 'comp-3', name: 'Component C', sku: 'SKU-C', currentStock: 20 },
    ]);
  });

  describe('previewConsumption', () => {
    it('should return consumption for all steps', async () => {
      const result = await service.previewConsumption('wf-1');

      expect(result.totalComponents.length).toBeGreaterThanOrEqual(2);
    });

    it('should throw if workflow not found', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.previewConsumption('invalid')).rejects.toThrow(AppError);
    });

    it('should include step information in consumption', async () => {
      const result = await service.previewConsumption('wf-1');

      const stepOneComponents = result.totalComponents.filter((c) => c.stepIndex === 0);
      expect(stepOneComponents.length).toBeGreaterThan(0);
      expect(stepOneComponents[0].stepName).toBe('Step 1');
    });

    it('should identify insufficient inventory', async () => {
      (prisma.component.findMany as jest.Mock).mockResolvedValue([
        { id: 'comp-1', name: 'Component A', sku: 'SKU-A', currentStock: 2 },
        { id: 'comp-2', name: 'Component B', sku: 'SKU-B', currentStock: 50 },
        { id: 'comp-3', name: 'Component C', sku: 'SKU-C', currentStock: 20 },
      ]);

      const result = await service.previewConsumption('wf-1');

      expect(result.hasSufficientInventory).toBe(false);
      expect(result.insufficientComponents).toContain('comp-1');
    });

    it('should include conditional components when condition is met', async () => {
      const result = await service.previewConsumption('wf-1', { size: 'Large' });

      const conditionalComp = result.totalComponents.find((c) => c.componentId === 'comp-3');
      expect(conditionalComp).toBeDefined();
    });

    it('should calculate cumulative consumption correctly', async () => {
      // Add duplicate component usage
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue({
        ...mockWorkflow,
        steps: [
          { id: 's1', name: 'Step 1', requiredComponents: [{ componentId: 'comp-1', quantity: 5, consumeOnComplete: true }] },
          { id: 's2', name: 'Step 2', requiredComponents: [{ componentId: 'comp-1', quantity: 3, consumeOnComplete: true }] },
        ],
      });

      const result = await service.previewConsumption('wf-1');

      // Should have two entries for comp-1 (one per step)
      const comp1Entries = result.totalComponents.filter((c) => c.componentId === 'comp-1');
      expect(comp1Entries).toHaveLength(2);
    });

    it('should skip components with consumeOnComplete false', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue({
        id: 'wf-1',
        name: 'Test Workflow',
        steps: [
          {
            id: 's1',
            name: 'Step 1',
            requiredComponents: [
              { componentId: 'comp-1', quantity: 5, consumeOnComplete: true },
              { componentId: 'comp-2', quantity: 3, consumeOnComplete: false },
            ],
          },
        ],
      });

      const result = await service.previewConsumption('wf-1');

      const comp2 = result.totalComponents.find((c) => c.componentId === 'comp-2');
      expect(comp2).toBeUndefined();
    });
  });

  describe('validateResources', () => {
    it('should validate resources for single strap', async () => {
      const result = await service.validateResources('wf-1', 1);

      expect(result.available).toBe(true);
      expect(result.maxBatchSize).toBeGreaterThan(0);
    });

    it('should calculate max batch size based on limiting component', async () => {
      (prisma.component.findMany as jest.Mock).mockResolvedValue([
        { id: 'comp-1', name: 'Component A', sku: 'SKU-A', currentStock: 10 },
        { id: 'comp-2', name: 'Component B', sku: 'SKU-B', currentStock: 100 },
        { id: 'comp-3', name: 'Component C', sku: 'SKU-C', currentStock: 50 },
      ]);

      const result = await service.validateResources('wf-1', 1);

      // comp-1 needs 5 per strap, has 10 stock = max 2 batches
      expect(result.maxBatchSize).toBe(2);
    });

    it('should identify shortfall for batch', async () => {
      (prisma.component.findMany as jest.Mock).mockResolvedValue([
        { id: 'comp-1', name: 'Component A', sku: 'SKU-A', currentStock: 5 },
        { id: 'comp-2', name: 'Component B', sku: 'SKU-B', currentStock: 100 },
        { id: 'comp-3', name: 'Component C', sku: 'SKU-C', currentStock: 50 },
      ]);

      const result = await service.validateResources('wf-1', 5);

      expect(result.available).toBe(false);
      const shortfallComp = result.components.find((c) => c.shortfall > 0);
      expect(shortfallComp).toBeDefined();
    });

    it('should return component requirements with details', async () => {
      const result = await service.validateResources('wf-1', 1);

      expect(result.components.length).toBeGreaterThan(0);
      expect(result.components[0]).toHaveProperty('componentId');
      expect(result.components[0]).toHaveProperty('componentName');
      expect(result.components[0]).toHaveProperty('required');
      expect(result.components[0]).toHaveProperty('available');
      expect(result.components[0]).toHaveProperty('shortfall');
    });
  });
});
