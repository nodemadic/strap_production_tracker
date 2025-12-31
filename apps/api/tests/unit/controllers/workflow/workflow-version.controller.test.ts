/**
 * Unit Tests for Workflow Version Controller
 * Story 6.7: Unit Test Suite Enhancement - Phase 6 AC 9
 */
import { Request, Response, NextFunction } from 'express';

// Mock WorkflowService methods - define before mock
const mockGetWorkflowVersionHistory = jest.fn();
const mockRollbackWorkflow = jest.fn();
const mockCompareWorkflowVersions = jest.fn();

// Mock prisma method
const mockWorkflowFindUnique = jest.fn();

jest.mock('../../../../src/services/workflow.service', () => ({
  WorkflowService: jest.fn().mockImplementation(() => ({
    getWorkflowVersionHistory: mockGetWorkflowVersionHistory,
    rollbackWorkflow: mockRollbackWorkflow,
    compareWorkflowVersions: mockCompareWorkflowVersions,
  })),
}));

// Mock prisma
jest.mock('../../../../src/utils/prisma', () => ({
  prisma: {
    workflow: { findUnique: mockWorkflowFindUnique },
  },
}));

// Mock schemas
jest.mock('../../../../src/schemas/workflow.schema', () => ({
  WorkflowIdParamSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: { id: 'wf-1' } }),
  },
  CompareVersionsParamsSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: { id: 'wf-1', otherId: 'wf-2' } }),
  },
}));

// Mock logger
jest.mock('../../../../src/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import {
  getWorkflowVersionHistory,
  rollbackWorkflow,
  compareWorkflowVersions,
} from '../../../../src/controllers/workflow/workflow-version.controller';

describe('Workflow Version Controller', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    mockReq = {
      body: {},
      params: { id: 'wf-1', version: '2' },
      query: {},
      user: { id: 'test-user', username: 'test-user', email: 'test@test.com', role: 'Admin' },
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
  });

  describe('getWorkflowVersionHistory', () => {
    beforeEach(() => {
      mockWorkflowFindUnique.mockResolvedValue({
        id: 'wf-1',
        name: 'Test Workflow',
      });
    });

    it('should return version history', async () => {
      const versions = [
        { id: 'wf-1-v1', version: 1 },
        { id: 'wf-1-v2', version: 2 },
      ];
      mockGetWorkflowVersionHistory.mockResolvedValue(versions);

      await getWorkflowVersionHistory(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({ versions });
    });

    it('should call next with error when workflow not found', async () => {
      mockWorkflowFindUnique.mockResolvedValue(null);

      await getWorkflowVersionHistory(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('rollbackWorkflow', () => {
    beforeEach(() => {
      mockWorkflowFindUnique.mockResolvedValue({
        id: 'wf-1',
        createdBy: 'test-user',
      });
    });

    it('should rollback to specified version', async () => {
      const rolledBack = { id: 'wf-1', version: 3 };
      mockRollbackWorkflow.mockResolvedValue(rolledBack);

      await rollbackWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith(rolledBack);
    });

    it('should call next with error when user not authenticated', async () => {
      mockReq.user = undefined;

      await rollbackWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call next with error when workflow not found', async () => {
      mockWorkflowFindUnique.mockResolvedValue(null);

      await rollbackWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call next with error when user lacks permission', async () => {
      mockReq.user = { id: 'other-user', username: 'other-user', email: 'other@test.com', role: 'Technician' };

      await rollbackWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call next with error for invalid version', async () => {
      mockReq.params = { id: 'wf-1', version: 'invalid' };

      await rollbackWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call next with error for negative version', async () => {
      mockReq.params = { id: 'wf-1', version: '-1' };

      await rollbackWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should allow admin to rollback any workflow', async () => {
      mockReq.user = { id: 'admin-user', username: 'admin-user', email: 'admin@test.com', role: 'Admin' };
      mockRollbackWorkflow.mockResolvedValue({ id: 'wf-1', version: 3 });

      await rollbackWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(201);
    });
  });

  describe('compareWorkflowVersions', () => {
    it('should return comparison of two workflows', async () => {
      const comparison = {
        baseWorkflow: { id: 'wf-1', version: 1 },
        compareWorkflow: { id: 'wf-2', version: 2 },
        differences: [{ field: 'name', base: 'Old', compare: 'New' }],
      };
      mockCompareWorkflowVersions.mockResolvedValue(comparison);
      mockReq.params = { id: 'wf-1', otherId: 'wf-2' };

      await compareWorkflowVersions(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(comparison);
    });

    it('should handle identical workflows', async () => {
      const comparison = {
        baseWorkflow: { id: 'wf-1' },
        compareWorkflow: { id: 'wf-1' },
        differences: [],
      };
      mockCompareWorkflowVersions.mockResolvedValue(comparison);

      await compareWorkflowVersions(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith(expect.objectContaining({ differences: [] }));
    });
  });
});
