/**
 * Unit Tests for Strap Controller
 * Story 4.1: Kanban Board Interface - Task 2
 */

import { Request, Response, NextFunction } from 'express';
import { getKanbanDataHandler, moveStrapHandler } from '../../../src/controllers/strap.controller';
import * as strapService from '../../../src/services/strap.service';
import { AppError } from '../../../src/utils/errors';

// Mock dependencies
jest.mock('../../../src/services/strap.service');
jest.mock('../../../src/utils/logger');

describe('Strap Controller', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRequest = {
      params: {},
      query: {},
      body: {},
    };
    mockResponse = {
      json: jest.fn(),
      status: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
  });

  describe('getKanbanDataHandler', () => {
    it('should return kanban data for valid workflow ID', async () => {
      const workflowId = '123e4567-e89b-12d3-a456-426614174000';
      const mockKanbanData = {
        workflowId,
        workflowName: 'Test Workflow',
        columns: [
          {
            stepIndex: 0,
            stepName: 'Step 1',
            straps: [],
            strapCount: 0,
          },
        ],
      };

      mockRequest.params = { workflowId };
      (strapService.getKanbanData as jest.Mock).mockResolvedValue(mockKanbanData);

      await getKanbanDataHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(strapService.getKanbanData).toHaveBeenCalledWith(workflowId, {});
      expect(mockResponse.json).toHaveBeenCalledWith(mockKanbanData);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should apply filters when provided', async () => {
      const workflowId = '123e4567-e89b-12d3-a456-426614174000';
      mockRequest.params = { workflowId };
      mockRequest.query = {
        productLine: 'Respiration',
        status: ['InProgress', 'Blocked'],
      };

      (strapService.getKanbanData as jest.Mock).mockResolvedValue({
        workflowId,
        workflowName: 'Test',
        columns: [],
      });

      await getKanbanDataHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(strapService.getKanbanData).toHaveBeenCalledWith(workflowId, {
        productLine: 'Respiration',
        status: ['InProgress', 'Blocked'],
      });
    });

    it('should call next with error for invalid workflow ID format', async () => {
      mockRequest.params = { workflowId: 'invalid-id' };

      await getKanbanDataHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
      expect(mockResponse.json).not.toHaveBeenCalled();
    });

    it('should call next with error when service throws', async () => {
      const workflowId = '123e4567-e89b-12d3-a456-426614174000';
      mockRequest.params = { workflowId };

      const serviceError = new AppError('Workflow not found', 404);
      (strapService.getKanbanData as jest.Mock).mockRejectedValue(serviceError);

      await getKanbanDataHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(serviceError);
      expect(mockResponse.json).not.toHaveBeenCalled();
    });
  });

  describe('moveStrapHandler', () => {
    it('should move strap successfully', async () => {
      const uid = 'STRAP-001';
      const userId = 'user-123';
      const mockResult = {
        strap: {
          uid,
          currentStepIndex: 1,
        },
        requiresPCB: false,
      };

      mockRequest.params = { uid };
      mockRequest.body = { toStep: 1, notes: 'Moving forward' };
      (mockRequest as any).user = { id: userId };

      (strapService.moveStrapToStep as jest.Mock).mockResolvedValue(mockResult);

      await moveStrapHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(strapService.moveStrapToStep).toHaveBeenCalledWith(uid, 1, 'Moving forward', userId);
      expect(mockResponse.json).toHaveBeenCalledWith(mockResult);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should call next with error when user not authenticated', async () => {
      mockRequest.params = { uid: 'STRAP-001' };
      mockRequest.body = { toStep: 1 };
      (mockRequest as any).user = undefined;

      await moveStrapHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
      expect(strapService.moveStrapToStep).not.toHaveBeenCalled();
    });

    it('should call next with validation error for invalid toStep', async () => {
      mockRequest.params = { uid: 'STRAP-001' };
      mockRequest.body = { toStep: 'invalid' };
      (mockRequest as any).user = { id: 'user-123' };

      await moveStrapHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(expect.any(AppError));
      expect(strapService.moveStrapToStep).not.toHaveBeenCalled();
    });

    it('should call next with error when service throws', async () => {
      mockRequest.params = { uid: 'STRAP-001' };
      mockRequest.body = { toStep: 99 };
      (mockRequest as any).user = { id: 'user-123' };

      const serviceError = new AppError('Invalid step index', 400);
      (strapService.moveStrapToStep as jest.Mock).mockRejectedValue(serviceError);

      await moveStrapHandler(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(serviceError);
      expect(mockResponse.json).not.toHaveBeenCalled();
    });
  });
});
