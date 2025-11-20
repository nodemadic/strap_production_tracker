/**
 * Unit Tests for Production Controller
 * Story 4.5.2: Dashboard & Production Page Enhancements
 */

import { Request, Response, NextFunction } from 'express';
import {
  getProductionMetrics,
  getCompletedInventory,
} from '../../../src/controllers/production.controller';
import * as productionMetricsService from '../../../src/services/production-metrics.service';
import { AppError } from '../../../src/utils/errors';

// Mock the service
jest.mock('../../../src/services/production-metrics.service');

// Mock logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
  },
}));

describe('Production Controller', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockRequest = {
      query: {},
    };
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
    jest.clearAllMocks();
  });

  describe('getProductionMetrics', () => {
    it('should return production metrics successfully', async () => {
      const mockMetrics = {
        metrics: [
          {
            workflowId: 'workflow-1',
            workflowName: 'Test Workflow',
            productLine: 'Respiration',
            planningBucketCount: 5,
            inProductionCount: 10,
            completedCount: 20,
          },
        ],
        timestamp: new Date(),
      };

      (
        productionMetricsService.getProductionMetrics as jest.Mock
      ).mockResolvedValue(mockMetrics);

      await getProductionMetrics(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(productionMetricsService.getProductionMetrics).toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(mockMetrics);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('should handle service errors', async () => {
      const mockError = new AppError('Service error', 500);

      (
        productionMetricsService.getProductionMetrics as jest.Mock
      ).mockRejectedValue(mockError);

      await getProductionMetrics(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(mockError);
      expect(mockResponse.json).not.toHaveBeenCalled();
    });
  });

  describe('getCompletedInventory', () => {
    it('should return completed inventory with default filters', async () => {
      const mockInventory = {
        items: [
          {
            uid: 'STRAP-001',
            productType: 'Respiration',
            completedAt: new Date(),
            components: [],
            workflowId: 'workflow-1',
            workflowName: 'Test Workflow',
          },
        ],
        total: 1,
        page: 1,
        limit: 50,
      };

      (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mockResolvedValue(mockInventory);

      await getCompletedInventory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(
        productionMetricsService.getCompletedInventory
      ).toHaveBeenCalledWith({
        productType: undefined,
        startDate: undefined,
        endDate: undefined,
        searchQuery: undefined,
        page: undefined,
        limit: undefined,
      });
      expect(mockResponse.status).toHaveBeenCalledWith(200);
      expect(mockResponse.json).toHaveBeenCalledWith(mockInventory);
    });

    it('should parse and apply product type filter', async () => {
      mockRequest.query = { productType: 'Blast' };

      const mockInventory = {
        items: [],
        total: 0,
        page: 1,
        limit: 50,
      };

      (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mockResolvedValue(mockInventory);

      await getCompletedInventory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(
        productionMetricsService.getCompletedInventory
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          productType: 'Blast',
        })
      );
    });

    it('should parse and apply date range filters', async () => {
      mockRequest.query = {
        startDate: '2024-01-01',
        endDate: '2024-01-31',
      };

      const mockInventory = {
        items: [],
        total: 0,
        page: 1,
        limit: 50,
      };

      (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mockResolvedValue(mockInventory);

      await getCompletedInventory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      const calledWith = (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mock.calls[0][0];

      expect(calledWith.startDate).toEqual(new Date('2024-01-01'));
      expect(calledWith.endDate).toEqual(new Date('2024-01-31'));
    });

    it('should parse and apply search query filter', async () => {
      mockRequest.query = { searchQuery: 'STRAP-TEST' };

      const mockInventory = {
        items: [],
        total: 0,
        page: 1,
        limit: 50,
      };

      (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mockResolvedValue(mockInventory);

      await getCompletedInventory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(
        productionMetricsService.getCompletedInventory
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          searchQuery: 'STRAP-TEST',
        })
      );
    });

    it('should parse and apply pagination parameters', async () => {
      mockRequest.query = { page: '2', limit: '25' };

      const mockInventory = {
        items: [],
        total: 50,
        page: 2,
        limit: 25,
      };

      (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mockResolvedValue(mockInventory);

      await getCompletedInventory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(
        productionMetricsService.getCompletedInventory
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 2,
          limit: 25,
        })
      );
    });

    it('should handle multiple filters simultaneously', async () => {
      mockRequest.query = {
        productType: 'Respiration',
        startDate: '2024-01-01',
        endDate: '2024-12-31',
        searchQuery: 'TEST',
        page: '3',
        limit: '20',
      };

      const mockInventory = {
        items: [],
        total: 100,
        page: 3,
        limit: 20,
      };

      (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mockResolvedValue(mockInventory);

      await getCompletedInventory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      const calledWith = (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mock.calls[0][0];

      expect(calledWith).toMatchObject({
        productType: 'Respiration',
        searchQuery: 'TEST',
        page: 3,
        limit: 20,
      });
      expect(calledWith.startDate).toEqual(new Date('2024-01-01'));
      expect(calledWith.endDate).toEqual(new Date('2024-12-31'));
    });

    it('should handle invalid date formats gracefully', async () => {
      mockRequest.query = {
        startDate: 'invalid-date',
        endDate: '2024-01-31',
      };

      const mockInventory = {
        items: [],
        total: 0,
        page: 1,
        limit: 50,
      };

      (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mockResolvedValue(mockInventory);

      await getCompletedInventory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      // Should still call service even with invalid date
      expect(
        productionMetricsService.getCompletedInventory
      ).toHaveBeenCalled();
    });

    it('should handle service errors', async () => {
      const mockError = new AppError('Service error', 500);

      (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mockRejectedValue(mockError);

      await getCompletedInventory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      expect(mockNext).toHaveBeenCalledWith(mockError);
      expect(mockResponse.json).not.toHaveBeenCalled();
    });

    it('should handle non-numeric pagination parameters', async () => {
      mockRequest.query = { page: 'invalid', limit: 'also-invalid' };

      const mockInventory = {
        items: [],
        total: 0,
        page: 1,
        limit: 50,
      };

      (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mockResolvedValue(mockInventory);

      await getCompletedInventory(
        mockRequest as Request,
        mockResponse as Response,
        mockNext
      );

      const calledWith = (
        productionMetricsService.getCompletedInventory as jest.Mock
      ).mock.calls[0][0];

      // parseInt of invalid strings returns NaN, which should be treated appropriately
      expect(calledWith.page).toBeNaN();
      expect(calledWith.limit).toBeNaN();
    });
  });
});
