/**
 * Unit Tests for WorkflowService
 * Story 3.1: Workflow Data Model and Engine
 * AC #1, #2, #3, #4, #5, #6 - Workflow business logic, validation, and versioning
 */

import { WorkflowService } from '../../../src/services/workflow.service';
import { WorkflowRepository } from '../../../src/repositories/workflow.repository';
import { ValidationError, NotFoundError } from '../../../src/utils/errors';

// Mock dependencies
jest.mock('../../../src/repositories/workflow.repository');
jest.mock('../../../src/utils/logger');

describe('WorkflowService', () => {
  let workflowService: WorkflowService;
  let mockWorkflowRepository: jest.Mocked<WorkflowRepository>;

  const validWorkflowSteps = [
    {
      id: 'step-1',
      order: 0,
      name: 'Step 1: Manual Task',
      type: 'Manual',
      estimatedDuration: 60,
      instructions: 'Do something manually',
      requiredComponents: [],
    },
    {
      id: 'step-2',
      order: 1,
      name: 'Step 2: Resource Consumption',
      type: 'ResourceConsumption',
      estimatedDuration: 30,
      requiredComponents: [
        {
          componentId: '550e8400-e29b-41d4-a716-446655440001',
          quantity: 2,
          consumeOnComplete: true,
        },
      ],
    },
    {
      id: 'step-3',
      order: 2,
      name: 'Step 3: Quality Gate',
      type: 'QualityGate',
      estimatedDuration: 15,
      requiredComponents: [],
      validationRules: { minQuality: 0.95 },
    },
    {
      id: 'step-4',
      order: 3,
      name: 'Step 4: PCB Assignment',
      type: 'PCBAssignment',
      estimatedDuration: 10,
      requiredComponents: [],
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();

    // Create service instance
    workflowService = new WorkflowService();

    // Get mocked repository
    mockWorkflowRepository = (workflowService as any)
      .workflowRepository as jest.Mocked<WorkflowRepository>;
  });

  describe('create', () => {
    const validCreateData = {
      name: 'Test Workflow',
      productLine: 'Respiration',
      description: 'A test workflow',
      steps: validWorkflowSteps,
      isDefault: false,
    };

    it('should create workflow with version 1 when no previous versions exist (AC #3)', async () => {
      mockWorkflowRepository.getLatestVersion.mockResolvedValue(null);
      mockWorkflowRepository.create.mockResolvedValue({
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Test Workflow',
        version: 1,
        productLine: 'Respiration',
        description: 'A test workflow',
        steps: validWorkflowSteps,
        isActive: true,
        isDefault: false,
        createdAt: new Date(),
        createdBy: 'user-123',
        updatedAt: new Date(),
        updatedBy: 'user-123',
      } as any);

      const result = await workflowService.create(validCreateData as any, 'user-123');

      expect(result.version).toBe(1);
      expect(mockWorkflowRepository.getLatestVersion).toHaveBeenCalledWith('Test Workflow');
      expect(mockWorkflowRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Workflow',
          version: 1,
          createdBy: 'user-123',
        })
      );
    });

    it('should increment version when previous version exists (AC #3)', async () => {
      mockWorkflowRepository.getLatestVersion.mockResolvedValue({
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Test Workflow',
        version: 2,
        productLine: 'Respiration',
      } as any);
      mockWorkflowRepository.create.mockResolvedValue({
        id: '550e8400-e29b-41d4-a716-446655440002',
        name: 'Test Workflow',
        version: 3,
      } as any);

      const result = await workflowService.create(validCreateData as any, 'user-123');

      expect(result.version).toBe(3);
      expect(mockWorkflowRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          version: 3,
        })
      );
    });

    it('should validate workflow steps before creating (AC #1)', async () => {
      // Verify validation happens by testing that invalid steps throw before repository is called
      const invalidData = {
        ...validCreateData,
        steps: [
          {
            id: 'step-1',
            order: 0,
            name: 'Invalid Step',
            type: 'InvalidType', // Invalid type
            estimatedDuration: 10,
          },
        ],
      };

      await expect(
        workflowService.create(invalidData as any, 'user-123')
      ).rejects.toThrow(ValidationError);

      // Repository should NOT have been called since validation failed first
      expect(mockWorkflowRepository.getLatestVersion).not.toHaveBeenCalled();
      expect(mockWorkflowRepository.create).not.toHaveBeenCalled();
    });

    it('should throw ValidationError for invalid step structure', async () => {
      const invalidData = {
        ...validCreateData,
        steps: [
          {
            id: 'step-1',
            order: 0,
            name: 'Invalid Step',
            type: 'InvalidType', // Invalid type (AC #2)
          },
        ],
      };

      await expect(
        workflowService.create(invalidData as any, 'user-123')
      ).rejects.toThrow(ValidationError);
    });
  });

  describe('validateWorkflowSteps', () => {
    it('should accept valid steps with all four types (AC #2)', () => {
      expect(() => {
        workflowService.validateWorkflowSteps(validWorkflowSteps);
      }).not.toThrow();
    });

    it('should throw ValidationError for invalid step type (AC #2)', () => {
      const invalidSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Invalid Step',
          type: 'InvalidType',
          estimatedDuration: 10,
        },
      ];

      expect(() => {
        workflowService.validateWorkflowSteps(invalidSteps);
      }).toThrow(ValidationError);
      expect(() => {
        workflowService.validateWorkflowSteps(invalidSteps);
      }).toThrow(/Invalid step type 'InvalidType'/);
    });

    it('should throw ValidationError for non-sequential order (AC #1)', () => {
      const nonSequentialSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Step 1',
          type: 'Manual',
          estimatedDuration: 10,
        },
        {
          id: 'step-2',
          order: 2, // Skipped 1
          name: 'Step 2',
          type: 'Manual',
          estimatedDuration: 10,
        },
      ];

      expect(() => {
        workflowService.validateWorkflowSteps(nonSequentialSteps);
      }).toThrow(ValidationError);
      expect(() => {
        workflowService.validateWorkflowSteps(nonSequentialSteps);
      }).toThrow(/Step order must be sequential/);
    });

    it('should throw ValidationError for negative estimatedDuration', () => {
      const invalidSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Step 1',
          type: 'Manual',
          estimatedDuration: -10, // Negative duration
        },
      ];

      expect(() => {
        workflowService.validateWorkflowSteps(invalidSteps);
      }).toThrow(ValidationError);
      expect(() => {
        workflowService.validateWorkflowSteps(invalidSteps);
      }).toThrow(/estimatedDuration must be >= 0/);
    });

    it('should throw ValidationError for empty steps array', () => {
      expect(() => {
        workflowService.validateWorkflowSteps([]);
      }).toThrow(ValidationError);
      expect(() => {
        workflowService.validateWorkflowSteps([]);
      }).toThrow(/must have at least one step/);
    });

    it('should validate requiredComponents structure (AC #5)', () => {
      const invalidComponentSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Step 1',
          type: 'ResourceConsumption',
          estimatedDuration: 10,
          requiredComponents: [
            {
              componentId: '550e8400-e29b-41d4-a716-446655440001',
              quantity: -1, // Invalid quantity
              consumeOnComplete: true,
            },
          ],
        },
      ];

      expect(() => {
        workflowService.validateWorkflowSteps(invalidComponentSteps);
      }).toThrow(ValidationError);
      expect(() => {
        workflowService.validateWorkflowSteps(invalidComponentSteps);
      }).toThrow(/Component quantity must be > 0/);
    });

    it('should throw ValidationError for missing required component fields', () => {
      const invalidComponentSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Step 1',
          type: 'ResourceConsumption',
          estimatedDuration: 10,
          requiredComponents: [
            {
              // Missing componentId
              quantity: 1,
              consumeOnComplete: true,
            },
          ],
        },
      ];

      expect(() => {
        workflowService.validateWorkflowSteps(invalidComponentSteps);
      }).toThrow(ValidationError);
      expect(() => {
        workflowService.validateWorkflowSteps(invalidComponentSteps);
      }).toThrow(/must have componentId/);
    });

    it('should throw ValidationError for invalid consumeOnComplete type', () => {
      const invalidComponentSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Step 1',
          type: 'ResourceConsumption',
          estimatedDuration: 10,
          requiredComponents: [
            {
              componentId: '550e8400-e29b-41d4-a716-446655440001',
              quantity: 1,
              consumeOnComplete: 'yes', // Should be boolean
            },
          ],
        },
      ];

      expect(() => {
        workflowService.validateWorkflowSteps(invalidComponentSteps);
      }).toThrow(ValidationError);
      expect(() => {
        workflowService.validateWorkflowSteps(invalidComponentSteps);
      }).toThrow(/consumeOnComplete must be boolean/);
    });
  });

  describe('update', () => {
    it('should update workflow with valid data', async () => {
      const existingWorkflow = {
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Existing Workflow',
        version: 1,
      };

      mockWorkflowRepository.findById.mockResolvedValue(existingWorkflow as any);
      mockWorkflowRepository.update.mockResolvedValue({
        ...existingWorkflow,
        description: 'Updated description',
      } as any);

      const result = await workflowService.update(
        '550e8400-e29b-41d4-a716-446655440001',
        { description: 'Updated description' },
        'user-123'
      );

      expect(result.description).toBe('Updated description');
      expect(mockWorkflowRepository.update).toHaveBeenCalledWith(
        '550e8400-e29b-41d4-a716-446655440001',
        expect.objectContaining({
          description: 'Updated description',
          updatedBy: 'user-123',
        })
      );
    });

    it('should throw NotFoundError when workflow does not exist', async () => {
      mockWorkflowRepository.findById.mockResolvedValue(null);

      await expect(
        workflowService.update('non-existent-id', {}, 'user-123')
      ).rejects.toThrow(NotFoundError);
    });

    it('should validate steps when updating steps', async () => {
      mockWorkflowRepository.findById.mockResolvedValue({
        id: '550e8400-e29b-41d4-a716-446655440001',
      } as any);

      const invalidSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Invalid Step',
          type: 'InvalidType',
        },
      ];

      await expect(
        workflowService.update(
          '550e8400-e29b-41d4-a716-446655440001',
          { steps: invalidSteps },
          'user-123'
        )
      ).rejects.toThrow(ValidationError);
    });
  });

  describe('createNewVersion', () => {
    const existingWorkflow = {
      id: '550e8400-e29b-41d4-a716-446655440001',
      name: 'Test Workflow',
      version: 2,
      productLine: 'Respiration',
      description: 'Original description',
      steps: validWorkflowSteps,
      isActive: true,
      isDefault: false,
      createdAt: new Date(),
      createdBy: 'user-123',
      updatedAt: new Date(),
    };

    it('should increment version number correctly (AC #3)', async () => {
      mockWorkflowRepository.getLatestVersion.mockResolvedValue(existingWorkflow as any);
      mockWorkflowRepository.create.mockResolvedValue({
        ...existingWorkflow,
        id: '550e8400-e29b-41d4-a716-446655440002',
        version: 3,
        description: 'Updated description',
      } as any);

      const result = await workflowService.createNewVersion('Test Workflow', {
        description: 'Updated description',
      });

      expect(result.version).toBe(3);
      expect(result.description).toBe('Updated description');
      expect(mockWorkflowRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Workflow',
          version: 3,
          description: 'Updated description',
        })
      );
    });

    it('should preserve workflow name (AC #3)', async () => {
      mockWorkflowRepository.getLatestVersion.mockResolvedValue(existingWorkflow as any);
      mockWorkflowRepository.create.mockResolvedValue({
        ...existingWorkflow,
        version: 3,
      } as any);

      await workflowService.createNewVersion('Test Workflow', {
        description: 'New description',
      });

      expect(mockWorkflowRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Workflow',
        })
      );
    });

    it('should throw NotFoundError when workflow does not exist', async () => {
      mockWorkflowRepository.getLatestVersion.mockResolvedValue(null);

      await expect(
        workflowService.createNewVersion('Non-existent Workflow', {})
      ).rejects.toThrow(NotFoundError);
    });

    it('should validate steps when updating steps', async () => {
      mockWorkflowRepository.getLatestVersion.mockResolvedValue(existingWorkflow as any);

      const invalidSteps = [
        {
          id: 'step-1',
          order: 0,
          name: 'Invalid Step',
          type: 'InvalidType',
        },
      ];

      await expect(
        workflowService.createNewVersion('Test Workflow', { steps: invalidSteps })
      ).rejects.toThrow(ValidationError);
    });
  });

  describe('getById', () => {
    it('should return workflow by ID', async () => {
      const mockWorkflow = {
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Test Workflow',
        version: 1,
      };

      mockWorkflowRepository.findById.mockResolvedValue(mockWorkflow as any);

      const result = await workflowService.getById('550e8400-e29b-41d4-a716-446655440001');

      expect(result).toEqual(mockWorkflow);
    });

    it('should throw NotFoundError when workflow does not exist', async () => {
      mockWorkflowRepository.findById.mockResolvedValue(null);

      await expect(
        workflowService.getById('non-existent-id')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('getAll', () => {
    it('should get workflows filtered by productLine', async () => {
      const mockWorkflows = [
        { id: '1', name: 'Workflow 1', productLine: 'Respiration' },
        { id: '2', name: 'Workflow 2', productLine: 'Respiration' },
      ];

      mockWorkflowRepository.findByProductLine.mockResolvedValue(mockWorkflows as any);

      const result = await workflowService.getAll({ productLine: 'Respiration' });

      expect(result).toEqual(mockWorkflows);
      expect(mockWorkflowRepository.findByProductLine).toHaveBeenCalledWith('Respiration', true);
    });

    it('should get all workflows when no filters provided', async () => {
      const mockWorkflows = [
        { id: '1', name: 'Workflow 1' },
        { id: '2', name: 'Workflow 2' },
      ];

      mockWorkflowRepository.findMany.mockResolvedValue(mockWorkflows as any);

      const result = await workflowService.getAll({});

      expect(result).toEqual(mockWorkflows);
      expect(mockWorkflowRepository.findMany).toHaveBeenCalledWith(undefined);
    });
  });

  describe('setDefault', () => {
    it('should set workflow as default for product line', async () => {
      const mockWorkflow = {
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Test Workflow',
        productLine: 'Respiration',
        isDefault: false,
      };

      const existingDefault = {
        id: '550e8400-e29b-41d4-a716-446655440002',
        name: 'Old Default',
        productLine: 'Respiration',
        isDefault: true,
      };

      mockWorkflowRepository.findById.mockResolvedValue(mockWorkflow as any);
      mockWorkflowRepository.findMany.mockResolvedValue([existingDefault] as any);
      mockWorkflowRepository.update.mockResolvedValueOnce({ ...existingDefault, isDefault: false } as any);
      mockWorkflowRepository.update.mockResolvedValueOnce({ ...mockWorkflow, isDefault: true } as any);

      const result = await workflowService.setDefault(
        '550e8400-e29b-41d4-a716-446655440001',
        'Respiration'
      );

      expect(result.isDefault).toBe(true);
      // Should unset existing default
      expect(mockWorkflowRepository.update).toHaveBeenNthCalledWith(
        1,
        '550e8400-e29b-41d4-a716-446655440002',
        { isDefault: false }
      );
      // Should set new default
      expect(mockWorkflowRepository.update).toHaveBeenNthCalledWith(
        2,
        '550e8400-e29b-41d4-a716-446655440001',
        { isDefault: true }
      );
    });
  });
});
