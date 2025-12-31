/**
 * Unit Tests for Workflow CRUD Controller
 * Story 6.7: Unit Test Suite Enhancement - Phase 6 AC 9
 */
import { Request, Response, NextFunction } from 'express';

// Mock WorkflowService - define inside factory to avoid hoisting issues
const mockCreate = jest.fn();
const mockGetAll = jest.fn();
const mockGetById = jest.fn();
const mockUpdate = jest.fn();
const mockSoftDelete = jest.fn();
const mockDuplicate = jest.fn();
const mockAutosave = jest.fn();
const mockCopyWorkflow = jest.fn();

jest.mock('../../../../src/services/workflow.service', () => ({
  WorkflowService: jest.fn().mockImplementation(() => ({
    create: mockCreate,
    getAll: mockGetAll,
    getById: mockGetById,
    update: mockUpdate,
    softDelete: mockSoftDelete,
    duplicate: mockDuplicate,
    autosave: mockAutosave,
    copyWorkflow: mockCopyWorkflow,
  })),
}));

// Mock schemas
jest.mock('../../../../src/schemas/workflow.schema', () => ({
  CreateWorkflowSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: {} }),
  },
  UpdateWorkflowSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: {} }),
  },
  WorkflowQuerySchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: {} }),
  },
  WorkflowIdParamSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: { id: 'wf-1' } }),
  },
  CopyWorkflowSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: { name: 'Copy' } }),
  },
}));

// Mock logger
jest.mock('../../../../src/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import {
  createWorkflow,
  listWorkflows,
  getWorkflow,
  updateWorkflow,
  deleteWorkflow,
  duplicateWorkflow,
  autosaveWorkflow,
  copyWorkflow,
} from '../../../../src/controllers/workflow/workflow-crud.controller';

describe('Workflow CRUD Controller', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    mockReq = {
      body: {},
      params: { id: 'wf-1' },
      query: {},
      user: { id: 'test-user', username: 'test-user', email: 'test@test.com', role: 'Admin' },
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      send: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
  });

  describe('createWorkflow', () => {
    it('should create workflow and return 201', async () => {
      mockCreate.mockResolvedValue({ id: 'wf-1', name: 'New', version: 1 });

      await createWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({ id: 'wf-1' }));
    });

    it('should call next with error on validation failure', async () => {
      const { CreateWorkflowSchema } = require('../../../../src/schemas/workflow.schema');
      CreateWorkflowSchema.safeParse.mockReturnValue({
        success: false,
        error: { errors: [{ message: 'Invalid name' }] },
      });

      await createWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call next with error when user not authenticated', async () => {
      mockReq.user = undefined;

      await createWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('listWorkflows', () => {
    it('should return list of workflows', async () => {
      const workflows = [{ id: 'wf-1' }, { id: 'wf-2' }];
      mockGetAll.mockResolvedValue(workflows);

      await listWorkflows(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({ data: workflows, count: 2 });
    });

    it('should handle empty workflow list', async () => {
      mockGetAll.mockResolvedValue([]);

      await listWorkflows(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith({ data: [], count: 0 });
    });
  });

  describe('getWorkflow', () => {
    it('should return single workflow', async () => {
      const workflow = { id: 'wf-1', name: 'Test' };
      mockGetById.mockResolvedValue(workflow);

      await getWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(workflow);
    });

    it('should call next on service error', async () => {
      mockGetById.mockRejectedValue(new Error('Not found'));

      await getWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('updateWorkflow', () => {
    it('should update workflow and return 200', async () => {
      const updated = { id: 'wf-1', name: 'Updated', version: 2 };
      mockUpdate.mockResolvedValue(updated);

      await updateWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(updated);
    });

    it('should call next with error when user not authenticated', async () => {
      mockReq.user = undefined;

      await updateWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('deleteWorkflow', () => {
    it('should soft delete workflow and return 204', async () => {
      mockSoftDelete.mockResolvedValue(undefined);

      await deleteWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(204);
      expect(mockRes.send).toHaveBeenCalled();
    });
  });

  describe('duplicateWorkflow', () => {
    it('should duplicate workflow and return 201', async () => {
      const duplicated = { id: 'wf-2', name: 'Duplicated' };
      mockDuplicate.mockResolvedValue(duplicated);

      await duplicateWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith(duplicated);
    });
  });

  describe('autosaveWorkflow', () => {
    it('should autosave and return 200', async () => {
      const saved = { id: 'wf-1', name: 'Autosaved', updatedAt: new Date() };
      mockAutosave.mockResolvedValue(saved);

      await autosaveWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({ message: 'Auto-save successful' }));
    });
  });

  describe('copyWorkflow', () => {
    it('should copy workflow with new name and return 201', async () => {
      const copied = { id: 'wf-3', name: 'Copy' };
      mockCopyWorkflow.mockResolvedValue(copied);

      await copyWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith(copied);
    });
  });
});
