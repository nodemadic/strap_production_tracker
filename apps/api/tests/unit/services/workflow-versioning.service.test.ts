/**
 * Unit Tests for Workflow Versioning and Copying
 * Story 5.5: Workflow Versioning and Copying
 * AC #1, #4, #5, #6, #7 - Version on update, copy, version history, comparison
 */

import { WorkflowCrudService } from '../../../src/services/workflow/workflow-crud.service';
import { WorkflowVersionService } from '../../../src/services/workflow/workflow-version.service';
import { WorkflowRepository } from '../../../src/repositories/workflow.repository';
import { WorkflowArchivedError, ConflictError, NotFoundError } from '../../../src/utils/errors';

// Mock dependencies
jest.mock('../../../src/repositories/workflow.repository');
jest.mock('../../../src/utils/logger');
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    workflow: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
  },
}));

import { prisma } from '../../../src/utils/prisma';

describe('Workflow Versioning and Copying (Story 5.5)', () => {
  let workflowCrudService: WorkflowCrudService;
  let workflowVersionService: WorkflowVersionService;
  let mockWorkflowRepository: jest.Mocked<WorkflowRepository>;

  const mockValidateSteps = jest.fn();

  const baseWorkflow = {
    id: 'workflow-1',
    name: 'Test Workflow',
    version: 1,
    productLine: 'Respiration',
    productLineId: 'pl-1',
    description: 'Test workflow description',
    documentation: 'Test documentation',
    tags: ['tag1', 'tag2'],
    steps: [
      {
        id: 'step-1',
        order: 0,
        name: 'Step 1',
        type: 'Action',
        estimatedDuration: 60,
        requiredComponents: [],
      },
    ],
    sizeConfiguration: { option: 'STANDARD' },
    status: 'Draft',
    isActive: true,
    isDefault: false,
    createdAt: new Date(),
    createdBy: 'user-1',
    updatedAt: new Date(),
    updatedBy: 'user-1',
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockWorkflowRepository = {
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      getLatestVersion: jest.fn(),
      findMany: jest.fn(),
      findByProductLine: jest.fn(),
    } as any;

    workflowCrudService = new WorkflowCrudService(mockWorkflowRepository);
    workflowVersionService = new WorkflowVersionService(mockWorkflowRepository);
  });

  describe('AC #1: Version on Update - Published Workflows', () => {
    it('should update Draft workflows in place', async () => {
      const draftWorkflow = { ...baseWorkflow, status: 'Draft' };
      mockWorkflowRepository.findById.mockResolvedValue(draftWorkflow as any);
      mockWorkflowRepository.update.mockResolvedValue({
        ...draftWorkflow,
        description: 'Updated description',
      } as any);

      const result = await workflowCrudService.update(
        'workflow-1',
        { description: 'Updated description' },
        'user-1',
        mockValidateSteps
      );

      expect(mockWorkflowRepository.update).toHaveBeenCalledWith('workflow-1', {
        description: 'Updated description',
        updatedBy: 'user-1',
      });
      expect(result.description).toBe('Updated description');
    });

    it('should create new version when updating Published workflows', async () => {
      const publishedWorkflow = { ...baseWorkflow, status: 'Published', version: 2 };
      mockWorkflowRepository.findById.mockResolvedValue(publishedWorkflow as any);
      mockWorkflowRepository.update.mockResolvedValue({
        ...publishedWorkflow,
        status: 'Archived',
        isDefault: false,
      } as any);
      mockWorkflowRepository.create.mockResolvedValue({
        ...publishedWorkflow,
        id: 'workflow-2',
        version: 3,
        status: 'Draft',
        description: 'Updated description',
      } as any);

      const result = await workflowCrudService.update(
        'workflow-1',
        { description: 'Updated description' },
        'user-1',
        mockValidateSteps
      );

      // Should archive original
      expect(mockWorkflowRepository.update).toHaveBeenCalledWith('workflow-1', {
        status: 'Archived',
        isDefault: false,
        updatedBy: 'user-1',
      });

      // Should create new version
      expect(mockWorkflowRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Test Workflow',
          version: 3,
          status: 'Draft',
          description: 'Updated description',
        })
      );

      expect(result.version).toBe(3);
      expect(result.status).toBe('Draft');
    });

    it('should throw WorkflowArchivedError when updating Archived workflows', async () => {
      const archivedWorkflow = { ...baseWorkflow, status: 'Archived' };
      mockWorkflowRepository.findById.mockResolvedValue(archivedWorkflow as any);

      await expect(
        workflowCrudService.update(
          'workflow-1',
          { description: 'Updated description' },
          'user-1',
          mockValidateSteps
        )
      ).rejects.toThrow(WorkflowArchivedError);
    });
  });

  describe('AC #4 & #5: Copy Workflow', () => {
    it('should copy workflow with user-provided name', async () => {
      mockWorkflowRepository.findById.mockResolvedValue(baseWorkflow as any);
      mockWorkflowRepository.getLatestVersion.mockResolvedValue(null);
      mockWorkflowRepository.create.mockResolvedValue({
        ...baseWorkflow,
        id: 'workflow-copy',
        name: 'My Custom Copy',
        version: 1,
        status: 'Draft',
        description: 'Copied from Test Workflow v1',
      } as any);

      const result = await workflowCrudService.copyWorkflow(
        'workflow-1',
        'My Custom Copy',
        'user-2'
      );

      expect(mockWorkflowRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'My Custom Copy',
          version: 1,
          status: 'Draft',
          description: 'Copied from Test Workflow v1',
          createdBy: 'user-2',
        })
      );
      expect(result.name).toBe('My Custom Copy');
      expect(result.version).toBe(1);
      expect(result.status).toBe('Draft');
    });

    it('should deep copy all workflow fields', async () => {
      mockWorkflowRepository.findById.mockResolvedValue(baseWorkflow as any);
      mockWorkflowRepository.getLatestVersion.mockResolvedValue(null);
      mockWorkflowRepository.create.mockImplementation((data: any) => Promise.resolve({
        id: 'workflow-copy',
        ...data,
      }));

      await workflowCrudService.copyWorkflow('workflow-1', 'Copy', 'user-2');

      expect(mockWorkflowRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          documentation: baseWorkflow.documentation,
          tags: baseWorkflow.tags,
          sizeConfiguration: expect.any(Object),
        })
      );
    });

    it('should throw ConflictError if workflow name already exists', async () => {
      mockWorkflowRepository.findById.mockResolvedValue(baseWorkflow as any);
      mockWorkflowRepository.getLatestVersion.mockResolvedValue({
        id: 'existing',
        name: 'Existing Workflow',
      } as any);

      await expect(
        workflowCrudService.copyWorkflow('workflow-1', 'Existing Workflow', 'user-2')
      ).rejects.toThrow(ConflictError);
    });

    it('should allow specifying different productLineId', async () => {
      mockWorkflowRepository.findById.mockResolvedValue(baseWorkflow as any);
      mockWorkflowRepository.getLatestVersion.mockResolvedValue(null);
      mockWorkflowRepository.create.mockImplementation((data: any) => Promise.resolve({
        id: 'workflow-copy',
        ...data,
      }));

      await workflowCrudService.copyWorkflow(
        'workflow-1',
        'Copy',
        'user-2',
        'different-pl-id'
      );

      expect(mockWorkflowRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          productLineId: 'different-pl-id',
        })
      );
    });
  });

  describe('AC #6: Version History', () => {
    it('should return enhanced version history with updatedAt and changeSummary', async () => {
      const mockVersions = [
        {
          id: 'v3',
          name: 'Test Workflow',
          version: 3,
          status: 'Draft',
          createdAt: new Date('2024-03-01'),
          createdBy: 'user-1',
          updatedAt: new Date('2024-03-02'),
          updatedBy: 'user-1',
          description: null,
          isActive: true,
          creator: { id: 'user-1', name: 'John Doe' },
          updater: { id: 'user-1', name: 'John Doe' },
        },
        {
          id: 'v2',
          name: 'Test Workflow',
          version: 2,
          status: 'Archived',
          createdAt: new Date('2024-02-01'),
          createdBy: 'user-1',
          updatedAt: new Date('2024-02-01'),
          updatedBy: 'user-1',
          description: null,
          isActive: false,
          creator: { id: 'user-1', name: 'John Doe' },
          updater: { id: 'user-1', name: 'John Doe' },
        },
      ];

      (prisma.workflow.findMany as jest.Mock).mockResolvedValue(mockVersions);

      const result = await workflowVersionService.getVersionHistory('Test Workflow');

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        id: 'v3',
        version: 3,
        status: 'Draft',
        createdByName: 'John Doe',
        updatedByName: 'John Doe',
        changeSummary: 'Draft - pending publication',
      });
      expect(result[1].changeSummary).toBe('Archived (superseded by v3)');
    });

    it('should include copy description in changeSummary', async () => {
      const mockVersions = [
        {
          id: 'v1',
          name: 'Copy Workflow',
          version: 1,
          status: 'Draft',
          createdAt: new Date(),
          createdBy: 'user-1',
          updatedAt: new Date(),
          updatedBy: 'user-1',
          description: 'Copied from Original v2',
          isActive: true,
          creator: { id: 'user-1', name: 'John Doe' },
          updater: null,
        },
      ];

      (prisma.workflow.findMany as jest.Mock).mockResolvedValue(mockVersions);

      const result = await workflowVersionService.getVersionHistory('Copy Workflow');

      expect(result[0].changeSummary).toBe('Copied from Original v2');
    });
  });

  describe('AC #7: Version Comparison', () => {
    it('should compare two workflow versions and return differences', async () => {
      const workflow1 = {
        id: 'v1',
        name: 'Test Workflow',
        version: 1,
        description: 'Original',
        documentation: 'Doc v1',
        tags: ['tag1'],
        steps: [
          { id: 'step-1', name: 'Step 1', type: 'Action', estimatedDuration: 60, requiredComponents: [] },
        ],
        sizeConfiguration: { option: 'STANDARD' },
      };

      const workflow2 = {
        id: 'v2',
        name: 'Test Workflow',
        version: 2,
        description: 'Updated',
        documentation: 'Doc v2',
        tags: ['tag1', 'tag2'],
        steps: [
          { id: 'step-1', name: 'Step 1 Updated', type: 'Action', estimatedDuration: 90, requiredComponents: [] },
        ],
        sizeConfiguration: { option: 'EXTENDED' },
      };

      (prisma.workflow.findUnique as jest.Mock)
        .mockResolvedValueOnce(workflow1)
        .mockResolvedValueOnce(workflow2);

      const result = await workflowVersionService.compareWorkflowVersions('v1', 'v2');

      expect(result.workflow1).toEqual({ id: 'v1', name: 'Test Workflow', version: 1 });
      expect(result.workflow2).toEqual({ id: 'v2', name: 'Test Workflow', version: 2 });
      expect(result.summary.totalChanges).toBeGreaterThan(0);
      expect(result.differences.length).toBeGreaterThan(0);

      // Check for expected differences
      const stepNameDiff = result.differences.find(d => d.field === 'steps[0].name');
      expect(stepNameDiff).toBeDefined();
      expect(stepNameDiff?.changeType).toBe('modified');
      expect(stepNameDiff?.workflow1Value).toBe('Step 1');
      expect(stepNameDiff?.workflow2Value).toBe('Step 1 Updated');
    });

    it('should identify added tags', async () => {
      const workflow1 = {
        id: 'v1',
        name: 'Test',
        version: 1,
        tags: ['tag1'],
        steps: [],
        sizeConfiguration: null,
        description: null,
        documentation: null,
      };

      const workflow2 = {
        id: 'v2',
        name: 'Test',
        version: 2,
        tags: ['tag1', 'tag2'],
        steps: [],
        sizeConfiguration: null,
        description: null,
        documentation: null,
      };

      (prisma.workflow.findUnique as jest.Mock)
        .mockResolvedValueOnce(workflow1)
        .mockResolvedValueOnce(workflow2);

      const result = await workflowVersionService.compareWorkflowVersions('v1', 'v2');

      const addedTag = result.differences.find(
        d => d.field === 'tags' && d.changeType === 'added' && d.workflow2Value === 'tag2'
      );
      expect(addedTag).toBeDefined();
      expect(result.summary.added).toBeGreaterThan(0);
    });

    it('should throw NotFoundError if workflow not found', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        workflowVersionService.compareWorkflowVersions('non-existent', 'v2')
      ).rejects.toThrow(NotFoundError);
    });

    it('should return empty differences for identical workflows', async () => {
      const workflow = {
        id: 'v1',
        name: 'Test',
        version: 1,
        tags: [],
        steps: [],
        sizeConfiguration: null,
        description: null,
        documentation: null,
      };

      (prisma.workflow.findUnique as jest.Mock)
        .mockResolvedValueOnce(workflow)
        .mockResolvedValueOnce(workflow);

      const result = await workflowVersionService.compareWorkflowVersions('v1', 'v1');

      expect(result.summary.totalChanges).toBe(0);
      expect(result.differences).toHaveLength(0);
    });
  });
});
