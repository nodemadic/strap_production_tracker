/**
 * Unit Tests for Workflow Library Controller
 * Story 6.7: Unit Test Suite Enhancement - Phase 6 AC 9
 */
import { Request, Response, NextFunction } from 'express';

// Mock WorkflowService - define methods before mock to avoid hoisting issues
const mockGetWorkflowLibrary = jest.fn();
const mockArchiveWorkflow = jest.fn();
const mockPublishWorkflow = jest.fn();
const mockSearchWorkflowsByComponent = jest.fn();

jest.mock('../../../../src/services/workflow.service', () => ({
  WorkflowService: jest.fn().mockImplementation(() => ({
    getWorkflowLibrary: mockGetWorkflowLibrary,
    archiveWorkflow: mockArchiveWorkflow,
    publishWorkflow: mockPublishWorkflow,
    searchWorkflowsByComponent: mockSearchWorkflowsByComponent,
  })),
}));

// Mock prisma
const mockFindUnique = jest.fn();
jest.mock('../../../../src/utils/prisma', () => ({
  prisma: {
    workflow: { findUnique: mockFindUnique },
  },
}));

// Mock schemas
jest.mock('../../../../src/schemas/workflow.schema', () => ({
  WorkflowLibraryFiltersSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: {} }),
  },
  ComponentSearchSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: { componentId: 'c1' } }),
  },
}));

// Mock logger
jest.mock('../../../../src/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import {
  getWorkflowLibrary,
  archiveWorkflow,
  publishWorkflow,
  searchWorkflowsByComponent,
} from '../../../../src/controllers/workflow/workflow-library.controller';

describe('Workflow Library Controller', () => {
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
    };
    mockNext = jest.fn();
  });

  describe('getWorkflowLibrary', () => {
    it('should return workflow library with count', async () => {
      const workflows = [{ id: 'wf-1' }, { id: 'wf-2' }];
      mockGetWorkflowLibrary.mockResolvedValue(workflows);

      await getWorkflowLibrary(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({ workflows, total: 2 });
    });

    it('should handle empty library', async () => {
      mockGetWorkflowLibrary.mockResolvedValue([]);

      await getWorkflowLibrary(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith({ workflows: [], total: 0 });
    });
  });

  describe('archiveWorkflow', () => {
    beforeEach(() => {
      mockFindUnique.mockResolvedValue({
        id: 'wf-1',
        createdBy: 'test-user',
      });
    });

    it('should archive workflow and return 200', async () => {
      const archived = { id: 'wf-1', status: 'Archived' };
      mockArchiveWorkflow.mockResolvedValue(archived);

      await archiveWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(archived);
    });

    it('should call next with error when user not authenticated', async () => {
      mockReq.user = undefined;

      await archiveWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call next with error when workflow not found', async () => {
      mockFindUnique.mockResolvedValue(null);

      await archiveWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call next with error when user is not creator or admin', async () => {
      mockReq.user = { id: 'other-user', username: 'other-user', email: 'other@test.com', role: 'Technician' };

      await archiveWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should allow admin to archive any workflow', async () => {
      mockReq.user = { id: 'admin-user', username: 'admin-user', email: 'admin@test.com', role: 'Admin' };
      mockArchiveWorkflow.mockResolvedValue({ id: 'wf-1', status: 'Archived' });

      await archiveWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
    });
  });

  describe('publishWorkflow', () => {
    beforeEach(() => {
      mockFindUnique.mockResolvedValue({
        id: 'wf-1',
        createdBy: 'test-user',
      });
    });

    it('should publish workflow and return 200', async () => {
      const published = { id: 'wf-1', status: 'Published' };
      mockPublishWorkflow.mockResolvedValue(published);

      await publishWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(published);
    });

    it('should call next with error when user not authenticated', async () => {
      mockReq.user = undefined;

      await publishWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call next with error when user lacks permission', async () => {
      mockReq.user = { id: 'other-user', username: 'other-user', email: 'other@test.com', role: 'Technician' };

      await publishWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('searchWorkflowsByComponent', () => {
    it('should return workflows using component', async () => {
      const workflows = [{ id: 'wf-1', name: 'Uses Component' }];
      mockSearchWorkflowsByComponent.mockResolvedValue(workflows);

      await searchWorkflowsByComponent(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith({ workflows });
    });

    it('should handle no matching workflows', async () => {
      mockSearchWorkflowsByComponent.mockResolvedValue([]);

      await searchWorkflowsByComponent(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith({ workflows: [] });
    });
  });
});
