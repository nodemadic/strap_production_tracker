import { WorkflowValidationService } from '../../../src/services/workflow-validation.service';
import { PrismaClient } from '@prisma/client';
import { AppError } from '../../../src/utils/errors';
import { prisma } from '../../../src/utils/prisma';

// Define types locally for testing (avoiding module resolution issues)
enum StepType {
  Manual = 'Manual',
  ResourceConsumption = 'ResourceConsumption',
  QualityGate = 'QualityGate',
  PCBAssignment = 'PCBAssignment',
}

interface RequiredComponent {
  componentId: string;
  quantity: number | string;
  consumeOnComplete: boolean;
}

interface ConditionalConsumption {
  condition: string;
  componentId: string;
  quantity: number | string;
  consumeOnComplete: boolean;
}

interface WorkflowStep {
  id: string;
  order: number;
  name: string;
  type: StepType;
  requiredComponents: RequiredComponent[];
  conditionalComponents?: ConditionalConsumption[];
  estimatedDuration: number;
  instructions?: string;
  validationRules?: Record<string, any>;
}

// Mock dependencies
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    component: {
      findMany: jest.fn(),
    },
    workflow: {
      findUnique: jest.fn(),
    },
  },
}));

jest.mock('../../../src/utils/logger', () => ({
  logger: {
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn(),
  },
}));

describe('WorkflowValidationService', () => {
  let service: WorkflowValidationService;

  beforeEach(() => {
    service = new WorkflowValidationService();
    jest.clearAllMocks();
  });

  describe('evaluateFormula', () => {
    it('should evaluate simple arithmetic formulas', () => {
      expect(service.evaluateFormula('2 * quantity', { quantity: 5 })).toBe(10);
      expect(service.evaluateFormula('0.5 * len', { len: 10 })).toBe(5); // Using 'len' instead of 'length' (reserved)
      expect(service.evaluateFormula('quantity + 10', { quantity: 5 })).toBe(15);
      expect(service.evaluateFormula('quantity - 3', { quantity: 10 })).toBe(7);
    });

    it('should evaluate formulas with math functions', () => {
      expect(service.evaluateFormula('max(quantity, 10)', { quantity: 5 })).toBe(10);
      expect(service.evaluateFormula('max(quantity, 10)', { quantity: 15 })).toBe(15);
      expect(service.evaluateFormula('min(quantity, 10)', { quantity: 5 })).toBe(5);
      expect(service.evaluateFormula('round(1.5 * len)', { len: 3.3 })).toBe(5); // Using 'len' instead of 'length'
      expect(service.evaluateFormula('ceil(len)', { len: 3.1 })).toBe(4);
      expect(service.evaluateFormula('floor(len)', { len: 3.9 })).toBe(3);
      expect(service.evaluateFormula('abs(quantity)', { quantity: -5 })).toBe(5);
    });

    it('should handle step references in formulas', () => {
      const context = {
        step0OutputPieces: 10,
        step0OutputLength: 2.5,
        step1OutputQuantity: 5
      };
      expect(service.evaluateFormula('step0OutputPieces + 5', context)).toBe(15);
      expect(service.evaluateFormula('2 * step0OutputLength', context)).toBe(5);
      expect(service.evaluateFormula('3 * step1OutputQuantity', context)).toBe(15);
    });

    it('should handle complex expressions', () => {
      const context = { quantity: 5, len: 10 };
      expect(service.evaluateFormula('(quantity + 5) * 2', context)).toBe(20);
      expect(service.evaluateFormula('2 * quantity + len', context)).toBe(20); // Using 'len' instead of 'length'
      expect(service.evaluateFormula('max(2 * quantity, len + 5)', context)).toBe(15); // Using 'len'
    });

    it('should throw AppError for invalid formula syntax', () => {
      expect(() => service.evaluateFormula('quantity **', { quantity: 5 }))
        .toThrow(AppError);
      expect(() => service.evaluateFormula('invalid ++ syntax', {}))
        .toThrow(AppError);
    });

    it('should throw AppError for missing variables', () => {
      expect(() => service.evaluateFormula('unknownVar * 2', {}))
        .toThrow(AppError);
      expect(() => service.evaluateFormula('quantity + missingVar', { quantity: 5 }))
        .toThrow(AppError);
    });

    it('should handle division by zero', () => {
      expect(service.evaluateFormula('10 / 0', {})).toBe(Infinity);
      expect(service.evaluateFormula('quantity / 0', { quantity: 10 })).toBe(Infinity);
    });
  });

  describe('shouldConsumeComponent', () => {
    it('should evaluate parameter-based conditions correctly', () => {
      expect(service.shouldConsumeComponent('productLine == "Respiration"', { productLine: 'Respiration' }))
        .toBe(true);
      expect(service.shouldConsumeComponent('productLine == "Blast"', { productLine: 'Respiration' }))
        .toBe(false);
      expect(service.shouldConsumeComponent('quantity > 10', { quantity: 15 }))
        .toBe(true);
      expect(service.shouldConsumeComponent('quantity > 10', { quantity: 5 }))
        .toBe(false);
      expect(service.shouldConsumeComponent('(len - 2.5) >= 0', { len: 2.5 }))  // Using 'len' instead of 'length'
        .toBe(true);
      expect(service.shouldConsumeComponent('(len - 2.5) >= 0', { len: 2.4 }))  // Using 'len'
        .toBe(false);
    });

    it('should evaluate step-based conditions correctly', () => {
      const context = {
        step0Status: 'Pass',
        step0PcbAssigned: true,
        step1Status: 'Fail',
        step1PcbAssigned: false
      };
      expect(service.shouldConsumeComponent('step0Status == "Pass"', context)).toBe(true);
      expect(service.shouldConsumeComponent('step0Status == "Fail"', context)).toBe(false);
      expect(service.shouldConsumeComponent('step0PcbAssigned', context)).toBe(true);
      expect(service.shouldConsumeComponent('step1PcbAssigned', context)).toBe(false);
    });

    it('should handle complex logical expressions', () => {
      const context = { quantity: 15, productLine: 'Blast', len: 3.0 };  // Using 'len'
      expect(service.shouldConsumeComponent('(quantity > 10) and (productLine == "Blast")', context))  // Using 'and'
        .toBe(true);
      expect(service.shouldConsumeComponent('(quantity > 10) and (productLine == "Respiration")', context))  // Using 'and'
        .toBe(false);
      expect(service.shouldConsumeComponent('(quantity < 5) or ((len - 2.5) >= 0)', context))  // Using 'or'
        .toBe(true);
      expect(service.shouldConsumeComponent('(quantity < 5) or (len < 2.5)', context))  // Using 'or'
        .toBe(false);
      expect(service.shouldConsumeComponent('not (quantity > 10)', context))  // Using 'not' instead of '!'
        .toBe(false);
      expect(service.shouldConsumeComponent('not (quantity < 10)', context))  // Using 'not' instead of '!'
        .toBe(true);
    });

    it('should default to false for invalid conditions', () => {
      expect(service.shouldConsumeComponent('invalid ** syntax', {})).toBe(false);
      expect(service.shouldConsumeComponent('unknownVar == 5', {})).toBe(false);
    });

    it('should handle truthy/falsy values correctly', () => {
      expect(service.shouldConsumeComponent('1', {})).toBe(true);
      expect(service.shouldConsumeComponent('0', {})).toBe(false);
      expect(service.shouldConsumeComponent('true', {})).toBe(true);
      expect(service.shouldConsumeComponent('false', {})).toBe(false);
    });
  });

  // Note: resolveQuantity and buildContext are private methods, so we test them indirectly through public methods

  describe('previewConsumption', () => {
    const mockWorkflow = {
      id: 'workflow-1',
      name: 'Test Workflow',
      steps: [
        {
          id: 'step-1',
          order: 0,
          name: 'Assembly',
          type: StepType.ResourceConsumption,
          requiredComponents: [
            { componentId: 'comp-1', quantity: 2, consumeOnComplete: true },
            { componentId: 'comp-2', quantity: 5, consumeOnComplete: true },
            { componentId: 'comp-3', quantity: 3, consumeOnComplete: false }
          ],
          estimatedDuration: 30
        },
        {
          id: 'step-2',
          order: 1,
          name: 'Testing',
          type: StepType.ResourceConsumption,
          requiredComponents: [
            { componentId: 'comp-1', quantity: 1, consumeOnComplete: true }
          ],
          conditionalComponents: [
            {
              condition: 'productLine == "Respiration"',
              componentId: 'comp-4',
              quantity: 2,
              consumeOnComplete: true
            }
          ],
          estimatedDuration: 15
        }
      ]
    };

    const mockComponents = [
      { id: 'comp-1', name: 'Component 1', sku: 'SKU-001', currentStock: 100 },
      { id: 'comp-2', name: 'Component 2', sku: 'SKU-002', currentStock: 50 },
      { id: 'comp-3', name: 'Component 3', sku: 'SKU-003', currentStock: 30 },
      { id: 'comp-4', name: 'Component 4', sku: 'SKU-004', currentStock: 10 }
    ];

    beforeEach(() => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
      (prisma.component.findMany as jest.Mock).mockResolvedValue(mockComponents);
    });

    it('should calculate consumption preview correctly with separate entries in order', async () => {
      const result = await service.previewConsumption('workflow-1', {});

      // Components are now listed separately, not aggregated, in consumption order
      expect(result.totalComponents).toHaveLength(3);

      // First: comp-1 from step-1 (Assembly)
      expect(result.totalComponents[0]).toMatchObject({
        componentId: 'comp-1',
        componentName: 'Component 1',
        plannedQuantity: 2,
        availableStock: 100,
        sufficient: true,
        stepIndex: 0,
        stepName: 'Assembly'
      });

      // Second: comp-2 from step-1 (Assembly)
      expect(result.totalComponents[1]).toMatchObject({
        componentId: 'comp-2',
        componentName: 'Component 2',
        plannedQuantity: 5,
        availableStock: 50,
        sufficient: true,
        stepIndex: 0,
        stepName: 'Assembly'
      });

      // Third: comp-1 again from step-2 (Testing)
      expect(result.totalComponents[2]).toMatchObject({
        componentId: 'comp-1',
        componentName: 'Component 1',
        plannedQuantity: 1,
        availableStock: 100,
        sufficient: true,
        stepIndex: 1,
        stepName: 'Testing'
      });

      expect(result.hasSufficientInventory).toBe(true);
      expect(result.insufficientComponents).toHaveLength(0);
    });

    it('should include conditional components when conditions are met', async () => {
      const result = await service.previewConsumption('workflow-1', { productLine: 'Respiration' });

      // 4 entries: comp-1 (step-1), comp-2 (step-1), comp-1 (step-2), comp-4 (step-2 conditional)
      expect(result.totalComponents).toHaveLength(4);

      // comp-4 should be the last entry (from step-2 conditional)
      const comp4 = result.totalComponents.find(c => c.componentId === 'comp-4');
      expect(comp4).toMatchObject({
        componentId: 'comp-4',
        plannedQuantity: 2,
        availableStock: 10,
        sufficient: true,
        stepIndex: 1,
        stepName: 'Testing'
      });
    });

    it('should exclude conditional components when conditions are not met', async () => {
      const result = await service.previewConsumption('workflow-1', { productLine: 'Blast' });

      const comp4 = result.totalComponents.find(c => c.componentId === 'comp-4');
      expect(comp4).toBeUndefined();
    });

    it('should identify insufficient inventory with cumulative tracking', async () => {
      (prisma.component.findMany as jest.Mock).mockResolvedValue([
        { id: 'comp-1', name: 'Component 1', sku: 'SKU-001', currentStock: 1 }, // Not enough (needs 2+1=3 total)
        { id: 'comp-2', name: 'Component 2', sku: 'SKU-002', currentStock: 50 }
      ]);

      const result = await service.previewConsumption('workflow-1', {});

      expect(result.hasSufficientInventory).toBe(false);
      expect(result.insufficientComponents).toContain('comp-1');

      // First comp-1 entry (needs 2, has 1) - insufficient
      expect(result.totalComponents[0].sufficient).toBe(false);
      expect(result.totalComponents[0].plannedQuantity).toBe(2);

      // Second entry is comp-2 (needs 5, has 50) - sufficient
      expect(result.totalComponents[1].sufficient).toBe(true);

      // Third entry is comp-1 again (cumulative 3, has 1) - also insufficient
      expect(result.totalComponents[2].sufficient).toBe(false);
      expect(result.totalComponents[2].plannedQuantity).toBe(1);
    });

    it('should evaluate formulas in quantities', async () => {
      const workflowWithFormula = {
        ...mockWorkflow,
        steps: [
          {
            ...mockWorkflow.steps[0],
            requiredComponents: [
              { componentId: 'comp-1', quantity: '2 * quantity', consumeOnComplete: true }
            ]
          }
        ]
      };
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(workflowWithFormula);
      (prisma.component.findMany as jest.Mock).mockResolvedValue([
        { id: 'comp-1', name: 'Component 1', sku: 'SKU-001', currentStock: 100 }
      ]);

      const result = await service.previewConsumption('workflow-1', { quantity: 5 });

      expect(result.totalComponents[0].plannedQuantity).toBe(10);
    });

    it('should throw error if workflow not found', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.previewConsumption('invalid-id', {}))
        .rejects.toThrow(AppError);
    });

    it('should only count components with consumeOnComplete: true', async () => {
      const result = await service.previewConsumption('workflow-1', {});

      // comp-3 has consumeOnComplete: false, so it shouldn't be included
      const comp3 = result.totalComponents.find(c => c.componentId === 'comp-3');
      expect(comp3).toBeUndefined();
    });
  });

  describe('validateResources', () => {
    const mockWorkflow = {
      id: 'workflow-1',
      name: 'Test Workflow',
      steps: [
        {
          id: 'step-1',
          order: 0,
          name: 'Assembly',
          type: StepType.ResourceConsumption,
          requiredComponents: [
            { componentId: 'comp-1', quantity: 2, consumeOnComplete: true },
            { componentId: 'comp-2', quantity: 5, consumeOnComplete: true }
          ],
          estimatedDuration: 30
        }
      ]
    };

    const mockComponents = [
      { id: 'comp-1', name: 'Component 1', sku: 'SKU-001', currentStock: 100 },
      { id: 'comp-2', name: 'Component 2', sku: 'SKU-002', currentStock: 50 }
    ];

    beforeEach(() => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
      (prisma.component.findMany as jest.Mock).mockResolvedValue(mockComponents);
    });

    it('should validate resources for single batch', async () => {
      const result = await service.validateResources('workflow-1', 1);

      expect(result.available).toBe(true);
      expect(result.components).toHaveLength(2);
      expect(result.components[0]).toMatchObject({
        componentId: 'comp-1',
        required: 2,
        available: 100,
        shortfall: 0
      });
      expect(result.maxBatchSize).toBe(10); // Limited by comp-2: 50/5 = 10
    });

    it('should validate resources for multiple batches', async () => {
      const result = await service.validateResources('workflow-1', 5);

      expect(result.available).toBe(true);
      expect(result.components[0]).toMatchObject({
        componentId: 'comp-1',
        required: 10, // 2 * 5
        available: 100,
        shortfall: 0
      });
      expect(result.components[1]).toMatchObject({
        componentId: 'comp-2',
        required: 25, // 5 * 5
        available: 50,
        shortfall: 0
      });
    });

    it('should identify resource shortfall', async () => {
      const result = await service.validateResources('workflow-1', 20);

      expect(result.available).toBe(false);
      expect(result.components[0]).toMatchObject({
        componentId: 'comp-1',
        required: 40,
        available: 100,
        shortfall: 0 // Still enough
      });
      expect(result.components[1]).toMatchObject({
        componentId: 'comp-2',
        required: 100,
        available: 50,
        shortfall: 50 // Not enough
      });
      expect(result.maxBatchSize).toBe(10);
    });

    it('should calculate correct max batch size', async () => {
      (prisma.component.findMany as jest.Mock).mockResolvedValue([
        { id: 'comp-1', name: 'Component 1', sku: 'SKU-001', currentStock: 20 }, // Can make 10 batches
        { id: 'comp-2', name: 'Component 2', sku: 'SKU-002', currentStock: 15 } // Can make 3 batches
      ]);

      const result = await service.validateResources('workflow-1', 1);

      expect(result.maxBatchSize).toBe(3); // Limited by comp-2
    });

    it('should handle zero stock correctly', async () => {
      (prisma.component.findMany as jest.Mock).mockResolvedValue([
        { id: 'comp-1', name: 'Component 1', sku: 'SKU-001', currentStock: 0 },
        { id: 'comp-2', name: 'Component 2', sku: 'SKU-002', currentStock: 50 }
      ]);

      const result = await service.validateResources('workflow-1', 1);

      expect(result.available).toBe(false);
      expect(result.maxBatchSize).toBe(0);
      expect(result.components[0].shortfall).toBe(2);
    });

    it('should throw error if workflow not found', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.validateResources('invalid-id', 1))
        .rejects.toThrow(AppError);
    });
  });

  // Note: validateStepStructure is a private method, tested indirectly through validateWorkflow

  describe('executeDryRun', () => {
    const mockWorkflow = {
      id: 'workflow-1',
      name: 'Test Workflow',
      steps: [
        {
          id: 'step-1',
          order: 0,
          name: 'Assembly',
          type: StepType.ResourceConsumption,
          requiredComponents: [
            { componentId: 'comp-1', quantity: 5, consumeOnComplete: true },
            { componentId: 'comp-2', quantity: 3, consumeOnComplete: true }
          ],
          estimatedDuration: 30
        },
        {
          id: 'step-2',
          order: 1,
          name: 'Testing',
          type: StepType.QualityGate,
          requiredComponents: [],
          estimatedDuration: 15
        },
        {
          id: 'step-3',
          order: 2,
          name: 'PCB Assignment',
          type: StepType.PCBAssignment,
          requiredComponents: [
            { componentId: 'comp-1', quantity: 2, consumeOnComplete: true }
          ],
          estimatedDuration: 10
        }
      ]
    };

    beforeEach(() => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
    });

    it('should execute workflow dry-run without database commits', async () => {
      const testData = {
        components: [
          { id: 'comp-1', currentStock: 100 },
          { id: 'comp-2', currentStock: 50 }
        ]
      };

      const result = await service.executeDryRun('workflow-1', { testData });

      expect(result.success).toBe(true);
      expect(result.executionTrace).toHaveLength(3);
      expect(result.errors).toHaveLength(0);
    });

    it('should capture state snapshots at each step', async () => {
      const testData = {
        components: [
          { id: 'comp-1', currentStock: 100 },
          { id: 'comp-2', currentStock: 50 }
        ]
      };

      const result = await service.executeDryRun('workflow-1', { testData });

      expect(result.executionTrace[0]).toMatchObject({
        stepIndex: 0,
        stepName: 'Assembly',
      });
      expect(result.executionTrace[0].inventoryState['comp-1']).toBe(95); // 100 - 5
      expect(result.executionTrace[0].inventoryState['comp-2']).toBe(47); // 50 - 3

      expect(result.executionTrace[2]).toMatchObject({
        stepIndex: 2,
        stepName: 'PCB Assignment',
      });
      expect(result.executionTrace[2].strapState.pcbAssigned).toBe(true);
    });

    it('should detect insufficient inventory during dry-run', async () => {
      const testData = {
        components: [
          { id: 'comp-1', currentStock: 3 }, // Not enough
          { id: 'comp-2', currentStock: 50 }
        ]
      };

      const result = await service.executeDryRun('workflow-1', { testData });

      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('Insufficient inventory');
    });

    it('should evaluate formulas during dry-run', async () => {
      const workflowWithFormula = {
        ...mockWorkflow,
        steps: [
          {
            ...mockWorkflow.steps[0],
            requiredComponents: [
              { componentId: 'comp-1', quantity: '2 * quantity', consumeOnComplete: true }
            ]
          }
        ]
      };
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(workflowWithFormula);

      const testData = {
        components: [
          { id: 'comp-1', currentStock: 100 }
        ]
      };

      const result = await service.executeDryRun('workflow-1', {
        testData,
        parameters: { quantity: 5 }
      });

      expect(result.success).toBe(true);
      expect(result.executionTrace[0].inventoryState['comp-1']).toBe(90); // 100 - (2*5)
    });

    it('should handle conditional components during dry-run', async () => {
      const workflowWithConditional = {
        ...mockWorkflow,
        steps: [
          {
            ...mockWorkflow.steps[0],
            conditionalComponents: [
              {
                condition: 'productLine == "Respiration"',
                componentId: 'comp-3',
                quantity: 2,
                consumeOnComplete: true
              }
            ]
          }
        ]
      };
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(workflowWithConditional);

      const testData = {
        components: [
          { id: 'comp-1', currentStock: 100 },
          { id: 'comp-2', currentStock: 50 },
          { id: 'comp-3', currentStock: 10 }
        ]
      };

      const result = await service.executeDryRun('workflow-1', {
        testData,
        parameters: { productLine: 'Respiration' }
      });

      expect(result.success).toBe(true);
      expect(result.executionTrace[0].inventoryState['comp-3']).toBe(8); // 10 - 2
    });

    it('should provide performance analysis', async () => {
      const testData = {
        components: [
          { id: 'comp-1', currentStock: 100 },
          { id: 'comp-2', currentStock: 50 }
        ]
      };

      const result = await service.executeDryRun('workflow-1', { testData });

      expect(result.performanceAnalysis).toBeDefined();
      expect(result.performanceAnalysis.estimatedTotalTime).toBe(55); // 30 + 15 + 10
      expect(result.totalExecutionTime).toBeGreaterThanOrEqual(0); // Can be 0 for very fast execution
    });

    it('should use real inventory when no test data provided', async () => {
      (prisma.component.findMany as jest.Mock).mockResolvedValue([
        { id: 'comp-1', currentStock: 100 },
        { id: 'comp-2', currentStock: 50 }
      ]);

      const result = await service.executeDryRun('workflow-1', {});

      expect(result.success).toBe(true);
      expect(prisma.component.findMany).toHaveBeenCalled();
    });

    it('should throw error if workflow not found', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.executeDryRun('invalid-id', {}))
        .rejects.toThrow(AppError);
    });
  });
});