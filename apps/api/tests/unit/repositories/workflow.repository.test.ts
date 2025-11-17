/**
 * Unit Tests for WorkflowRepository
 * Story 3.1: Workflow Data Model and Engine
 * AC #1, #3 - Workflow CRUD and versioning
 */

import { WorkflowRepository } from '../../../src/repositories/workflow.repository';
import { PrismaClient } from '@prisma/client';

describe('WorkflowRepository', () => {
  let repository: WorkflowRepository;
  let mockPrisma: any;

  beforeEach(() => {
    // Mock Prisma client
    mockPrisma = {
      workflow: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    repository = new WorkflowRepository(mockPrisma as unknown as PrismaClient);
  });

  describe('findByProductLine', () => {
    it('should find workflows by product line with active filter', async () => {
      const mockWorkflows = [
        {
          id: '550e8400-e29b-41d4-a716-446655440001',
          name: 'Respiration Assembly',
          version: 2,
          productLine: 'Respiration',
          isActive: true,
          isDefault: false,
          steps: [],
        },
        {
          id: '550e8400-e29b-41d4-a716-446655440002',
          name: 'Respiration Assembly',
          version: 1,
          productLine: 'Respiration',
          isActive: true,
          isDefault: false,
          steps: [],
        },
      ];

      mockPrisma.workflow.findMany.mockResolvedValue(mockWorkflows);

      const result = await repository.findByProductLine('Respiration', true);

      expect(result).toEqual(mockWorkflows);
      expect(mockPrisma.workflow.findMany).toHaveBeenCalledWith({
        where: {
          productLine: 'Respiration',
          isActive: true,
        },
        orderBy: { version: 'desc' },
      });
    });

    it('should find workflows without active filter when activeOnly is false', async () => {
      const mockWorkflows = [
        {
          id: '550e8400-e29b-41d4-a716-446655440001',
          name: 'Blast Assembly',
          version: 1,
          productLine: 'Blast',
          isActive: false,
          isDefault: false,
          steps: [],
        },
      ];

      mockPrisma.workflow.findMany.mockResolvedValue(mockWorkflows);

      const result = await repository.findByProductLine('Blast', false);

      expect(result).toEqual(mockWorkflows);
      expect(mockPrisma.workflow.findMany).toHaveBeenCalledWith({
        where: {
          productLine: 'Blast',
        },
        orderBy: { version: 'desc' },
      });
    });

    it('should work with transaction client', async () => {
      const mockTx = { workflow: { findMany: jest.fn().mockResolvedValue([]) } };

      await repository.findByProductLine('Internal', true, mockTx as any);

      expect(mockTx.workflow.findMany).toHaveBeenCalled();
    });
  });

  describe('getLatestVersion', () => {
    it('should return workflow with highest version number', async () => {
      const mockWorkflow = {
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Standard Assembly',
        version: 5,
        productLine: 'Respiration',
        isActive: true,
        isDefault: false,
        steps: [],
      };

      mockPrisma.workflow.findFirst.mockResolvedValue(mockWorkflow);

      const result = await repository.getLatestVersion('Standard Assembly');

      expect(result).toEqual(mockWorkflow);
      expect(mockPrisma.workflow.findFirst).toHaveBeenCalledWith({
        where: { name: 'Standard Assembly' },
        orderBy: { version: 'desc' },
      });
    });

    it('should return null when no workflow exists with given name', async () => {
      mockPrisma.workflow.findFirst.mockResolvedValue(null);

      const result = await repository.getLatestVersion('Non-existent Workflow');

      expect(result).toBeNull();
      expect(mockPrisma.workflow.findFirst).toHaveBeenCalledWith({
        where: { name: 'Non-existent Workflow' },
        orderBy: { version: 'desc' },
      });
    });

    it('should work with transaction client', async () => {
      const mockTx = { workflow: { findFirst: jest.fn().mockResolvedValue(null) } };

      await repository.getLatestVersion('Test Workflow', mockTx as any);

      expect(mockTx.workflow.findFirst).toHaveBeenCalled();
    });
  });

  describe('findActive', () => {
    it('should find all active workflows', async () => {
      const mockWorkflows = [
        {
          id: '550e8400-e29b-41d4-a716-446655440001',
          name: 'Active Workflow 1',
          version: 1,
          isActive: true,
          isDefault: false,
        },
        {
          id: '550e8400-e29b-41d4-a716-446655440002',
          name: 'Active Workflow 2',
          version: 1,
          isActive: true,
          isDefault: false,
        },
      ];

      mockPrisma.workflow.findMany.mockResolvedValue(mockWorkflows);

      const result = await repository.findActive();

      expect(result).toEqual(mockWorkflows);
      expect(mockPrisma.workflow.findMany).toHaveBeenCalledWith({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      });
    });

    it('should work with transaction client', async () => {
      const mockTx = { workflow: { findMany: jest.fn().mockResolvedValue([]) } };

      await repository.findActive(mockTx as any);

      expect(mockTx.workflow.findMany).toHaveBeenCalled();
    });
  });

  describe('findDefault', () => {
    it('should find default workflow for product line', async () => {
      const mockWorkflow = {
        id: '550e8400-e29b-41d4-a716-446655440001',
        name: 'Default Respiration Workflow',
        version: 1,
        productLine: 'Respiration',
        isActive: true,
        isDefault: true,
        steps: [],
      };

      mockPrisma.workflow.findFirst.mockResolvedValue(mockWorkflow);

      const result = await repository.findDefault('Respiration');

      expect(result).toEqual(mockWorkflow);
      expect(mockPrisma.workflow.findFirst).toHaveBeenCalledWith({
        where: {
          productLine: 'Respiration',
          isDefault: true,
          isActive: true,
        },
      });
    });

    it('should return null when no default workflow exists', async () => {
      mockPrisma.workflow.findFirst.mockResolvedValue(null);

      const result = await repository.findDefault('Blast');

      expect(result).toBeNull();
    });

    it('should work with transaction client', async () => {
      const mockTx = { workflow: { findFirst: jest.fn().mockResolvedValue(null) } };

      await repository.findDefault('Internal', mockTx as any);

      expect(mockTx.workflow.findFirst).toHaveBeenCalled();
    });
  });
});
