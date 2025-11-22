/**
 * Test for Workflow Publish Functionality
 * Verifies that publishing a workflow changes status from Draft to Published
 */

import { WorkflowLibraryService } from '../../../src/services/workflow/workflow-library.service';
import { WorkflowRepository } from '../../../src/repositories/workflow.repository';
import { WorkflowStatus } from '@prisma/client';

describe('WorkflowLibraryService - Publish', () => {
  let service: WorkflowLibraryService;
  let mockRepository: jest.Mocked<WorkflowRepository>;

  beforeEach(() => {
    mockRepository = {
      update: jest.fn(),
    } as any;

    service = new WorkflowLibraryService(mockRepository);
  });

  it('should update workflow status to Published', async () => {
    const workflowId = 'test-workflow-id';
    const userId = 'test-user-id';

    const mockWorkflow = {
      id: workflowId,
      name: 'Test Workflow',
      status: WorkflowStatus.Draft,
      steps: [
        {
          id: 'step1',
          name: 'Step 1',
          type: 'manual',
          order: 1,
          requiredComponents: [],
        },
      ],
    };

    const getByIdFn = jest.fn().mockResolvedValue(mockWorkflow);
    const validateStepsFn = jest.fn();

    mockRepository.update.mockResolvedValue({
      ...mockWorkflow,
      status: WorkflowStatus.Published,
      isActive: true,
      updatedBy: userId,
    } as any);

    const result = await service.publish(
      workflowId,
      userId,
      getByIdFn,
      validateStepsFn
    );

    // Verify the workflow was fetched
    expect(getByIdFn).toHaveBeenCalledWith(workflowId);

    // Verify steps were validated
    expect(validateStepsFn).toHaveBeenCalledWith(mockWorkflow.steps);

    // Verify repository update was called with correct parameters
    expect(mockRepository.update).toHaveBeenCalledWith(workflowId, {
      status: WorkflowStatus.Published,
      isActive: true,
      updatedBy: userId,
    });

    // Verify the result has Published status
    expect(result.status).toBe(WorkflowStatus.Published);
  });

  it('should validate steps before publishing', async () => {
    const workflowId = 'test-workflow-id';
    const userId = 'test-user-id';

    const mockWorkflow = {
      id: workflowId,
      name: 'Test Workflow',
      status: WorkflowStatus.Draft,
      steps: [],
    };

    const getByIdFn = jest.fn().mockResolvedValue(mockWorkflow);
    const validateStepsFn = jest.fn().mockImplementation(() => {
      throw new Error('Invalid workflow steps');
    });

    await expect(
      service.publish(workflowId, userId, getByIdFn, validateStepsFn)
    ).rejects.toThrow('Invalid workflow steps');

    // Verify validation was attempted
    expect(validateStepsFn).toHaveBeenCalledWith([]);

    // Verify update was not called due to validation failure
    expect(mockRepository.update).not.toHaveBeenCalled();
  });
});