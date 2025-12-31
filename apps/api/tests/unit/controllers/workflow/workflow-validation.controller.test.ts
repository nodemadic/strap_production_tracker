/**
 * Unit Tests for Workflow Validation Controller
 * Story 6.7: Unit Test Suite Enhancement - Phase 6 AC 9
 */
import { Request, Response, NextFunction } from 'express';

// Mock WorkflowService methods - define before mock
const mockTestWorkflowExecution = jest.fn();

// Mock WorkflowValidationService methods
const mockValidateWorkflow = jest.fn();
const mockPreviewConsumption = jest.fn();
const mockValidateResources = jest.fn();
const mockDryRun = jest.fn();
const mockGetValidationHistory = jest.fn();

// Mock WorkflowTestDataService methods
const mockGenerateTestData = jest.fn();

// Mock prisma methods
const mockWorkflowFindUnique = jest.fn();
const mockWorkflowValidationCreate = jest.fn();

jest.mock('../../../../src/services/workflow.service', () => ({
  WorkflowService: jest.fn().mockImplementation(() => ({
    testWorkflowExecution: mockTestWorkflowExecution,
  })),
}));

jest.mock('../../../../src/services/workflow-validation.service', () => ({
  WorkflowValidationService: jest.fn().mockImplementation(() => ({
    validateWorkflow: mockValidateWorkflow,
    previewConsumption: mockPreviewConsumption,
    validateResources: mockValidateResources,
    dryRun: mockDryRun,
    getValidationHistory: mockGetValidationHistory,
  })),
}));

jest.mock('../../../../src/services/workflow-test-data.service', () => ({
  WorkflowTestDataService: jest.fn().mockImplementation(() => ({
    generateTestData: mockGenerateTestData,
  })),
}));

// Mock prisma
jest.mock('../../../../src/utils/prisma', () => ({
  prisma: {
    workflow: { findUnique: mockWorkflowFindUnique },
    workflowValidation: { create: mockWorkflowValidationCreate },
  },
}));

// Mock schemas
jest.mock('../../../../src/schemas/workflow.schema', () => ({
  PreviewConsumptionSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: { parameters: {} } }),
  },
  ValidateResourcesSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: { batchSize: 1 } }),
  },
  DryRunRequestSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: {} }),
  },
  TestDataRequestSchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: {} }),
  },
  ValidateWorkflowRequestSchema: {
    parse: jest.fn().mockReturnValue({ steps: [] }),
  },
  ValidationHistoryQuerySchema: {
    safeParse: jest.fn().mockReturnValue({ success: true, data: {} }),
  },
}));

// Mock logger
jest.mock('../../../../src/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import {
  testWorkflow,
  validateWorkflow,
  previewConsumption,
  validateResources,
  dryRunWorkflow,
  generateTestData,
  getValidationHistory,
} from '../../../../src/controllers/workflow/workflow-validation.controller';

describe('Workflow Validation Controller', () => {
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

  describe('testWorkflow', () => {
    it('should execute test and return 200', async () => {
      const testResult = { success: true, executionTrace: [] };
      mockTestWorkflowExecution.mockResolvedValue(testResult);

      await testWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(testResult);
    });
  });

  describe('validateWorkflow', () => {
    it('should return 200 for valid workflow', async () => {
      mockValidateWorkflow.mockResolvedValue({ valid: true, errors: [] });

      await validateWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
    });

    it('should return 400 for invalid workflow', async () => {
      mockValidateWorkflow.mockResolvedValue({ valid: false, errors: ['Error'] });

      await validateWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(400);
    });
  });

  describe('previewConsumption', () => {
    it('should return consumption preview', async () => {
      const preview = {
        totalComponents: [{ componentId: 'c1', quantity: 5 }],
        hasSufficientInventory: true,
      };
      mockPreviewConsumption.mockResolvedValue(preview);

      await previewConsumption(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(preview);
    });
  });

  describe('validateResources', () => {
    it('should return resource validation result', async () => {
      const validation = { available: true, components: [], maxBatchSize: 10 };
      mockValidateResources.mockResolvedValue(validation);

      await validateResources(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(validation);
    });
  });

  describe('dryRunWorkflow', () => {
    it('should execute dry run and store result', async () => {
      const dryRunResult = { success: true, executionTrace: [], errors: [], warnings: [] };
      mockDryRun.mockResolvedValue(dryRunResult);
      mockWorkflowFindUnique.mockResolvedValue({ id: 'wf-1', version: 1 });

      await dryRunWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockWorkflowValidationCreate).toHaveBeenCalled();
    });

    it('should call next with error when user not authenticated', async () => {
      mockReq.user = undefined;

      await dryRunWorkflow(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('generateTestData', () => {
    it('should generate test data and return 200', async () => {
      const testData = { components: [], straps: [] };
      mockGenerateTestData.mockResolvedValue(testData);

      await generateTestData(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(testData);
    });
  });

  describe('getValidationHistory', () => {
    it('should return validation history', async () => {
      const history = [{ id: 'v1', result: 'passed' }];
      mockGetValidationHistory.mockResolvedValue(history);

      await getValidationHistory(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(200);
      expect(mockRes.json).toHaveBeenCalledWith(history);
    });
  });
});
