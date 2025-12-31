/**
 * Unit Tests for Dry-Run Execution Service
 * Story 6.7: Unit Test Suite Enhancement - Phase 5 AC 8
 */
import { DryRunExecutionService } from '../../../../src/services/workflow-validation/dry-run-execution.service';
import { prisma } from '../../../../src/utils/prisma';
import { AppError } from '../../../../src/utils/errors';

// Mock prisma
jest.mock('../../../../src/utils/prisma', () => ({
  prisma: {
    workflow: { findUnique: jest.fn() },
    component: { findMany: jest.fn() },
  },
}));

// Mock logger
jest.mock('../../../../src/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// Mock FormulaEvaluationService
jest.mock('../../../../src/services/workflow-validation/formula-evaluation.service', () => ({
  FormulaEvaluationService: jest.fn().mockImplementation(() => ({
    resolveQuantity: jest.fn((q) => (typeof q === 'number' ? q : 1)),
    shouldConsumeComponent: jest.fn(() => false),
  })),
}));

// Mock PerformanceAnalysisService
jest.mock('../../../../src/services/workflow-validation/performance-analysis.service', () => ({
  PerformanceAnalysisService: jest.fn().mockImplementation(() => ({
    calculateStepComplexity: jest.fn(() => 0.5),
    analyzePerformance: jest.fn(() => ({ bottlenecks: [], recommendations: [] })),
  })),
}));

describe('DryRunExecutionService', () => {
  let service: DryRunExecutionService;

  const mockWorkflow = {
    id: 'wf-1',
    name: 'Test Workflow',
    steps: [
      {
        id: 's1',
        name: 'Step 1',
        type: 'Action',
        requiredComponents: [{ componentId: 'comp-1', quantity: 2, consumeOnComplete: true }],
        conditionalComponents: [],
      },
      {
        id: 's2',
        name: 'Step 2',
        type: 'Action',
        requiredComponents: [{ componentId: 'comp-2', quantity: 1, consumeOnComplete: true }],
        conditionalComponents: [],
      },
    ],
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new DryRunExecutionService();
    (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
    (prisma.component.findMany as jest.Mock).mockResolvedValue([
      { id: 'comp-1', currentStock: 100 },
      { id: 'comp-2', currentStock: 50 },
    ]);
  });

  describe('executeDryRun', () => {
    it('should execute all steps successfully with sufficient inventory', async () => {
      const result = await service.executeDryRun('wf-1');

      expect(result.success).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.executionTrace).toHaveLength(2);
    });

    it('should throw if workflow not found', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.executeDryRun('invalid')).rejects.toThrow(AppError);
    });

    it('should return errors for insufficient inventory', async () => {
      (prisma.component.findMany as jest.Mock).mockResolvedValue([
        { id: 'comp-1', currentStock: 1 },
        { id: 'comp-2', currentStock: 50 },
      ]);

      const result = await service.executeDryRun('wf-1');

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('Insufficient inventory');
    });

    it('should capture execution trace with snapshots', async () => {
      const result = await service.executeDryRun('wf-1');

      expect(result.executionTrace[0]).toHaveProperty('stepIndex', 0);
      expect(result.executionTrace[0]).toHaveProperty('stepName', 'Step 1');
      expect(result.executionTrace[0]).toHaveProperty('inventoryState');
      expect(result.executionTrace[0]).toHaveProperty('strapState');
      expect(result.executionTrace[0]).toHaveProperty('performanceMetrics');
    });

    it('should track inventory state changes across steps', async () => {
      const result = await service.executeDryRun('wf-1');

      // After step 1, comp-1 should be reduced
      expect(result.executionTrace[0].inventoryState['comp-1']).toBe(98);
      // After step 2, comp-2 should be reduced
      expect(result.executionTrace[1].inventoryState['comp-2']).toBe(49);
    });

    it('should use test data when provided', async () => {
      const result = await service.executeDryRun('wf-1', {
        testData: {
          components: [
            { id: 'comp-1', currentStock: 10 },
            { id: 'comp-2', currentStock: 5 },
          ],
        },
      });

      expect(result.success).toBe(true);
      // Should use test data instead of real inventory
      expect(prisma.component.findMany).not.toHaveBeenCalled();
    });

    it('should track strap state through execution', async () => {
      const result = await service.executeDryRun('wf-1');

      expect(result.executionTrace[0].strapState.currentStepIndex).toBe(0);
      expect(result.executionTrace[1].strapState.currentStepIndex).toBe(1);
    });

    it('should handle PCBAssignment steps', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue({
        ...mockWorkflow,
        steps: [
          { id: 's1', name: 'Assign PCB', type: 'PCBAssignment', requiredComponents: [] },
          ...mockWorkflow.steps,
        ],
      });

      const result = await service.executeDryRun('wf-1');

      expect(result.executionTrace[0].strapState.pcbAssigned).toBe(true);
    });

    it('should include performance analysis', async () => {
      const result = await service.executeDryRun('wf-1');

      expect(result.performanceAnalysis).toBeDefined();
    });

    it('should measure total execution time', async () => {
      const result = await service.executeDryRun('wf-1');

      expect(result.totalExecutionTime).toBeGreaterThanOrEqual(0);
    });
  });
});
