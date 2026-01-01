/**
 * Unit Tests for Strap Creation Service
 * Story 6.7: Unit Test Suite Enhancement - Phase 4 AC 7
 */
import {
  generateStrapUID,
  preAllocateComponents,
  createStrap,
  createStrapBatch,
} from '../../../src/services/strap-creation.service';
import { prisma } from '../../../src/utils/prisma';
import { AppError } from '../../../src/utils/errors';
import { StrapPriority, Workflow } from '@strap-tracker/shared/types';

// Mock prisma
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    $transaction: jest.fn((fn) => fn(mockTx)),
    workflow: { findUnique: jest.fn() },
    strap: { findUnique: jest.fn(), create: jest.fn() },
    component: { findUnique: jest.fn(), update: jest.fn() },
  },
}));

// Mock dependencies
jest.mock('../../../src/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

jest.mock('../../../src/repositories/strap.repository', () => ({
  StrapRepository: jest.fn().mockImplementation(() => ({
    getMaxUid: jest.fn().mockResolvedValue(null),
    createWithTransaction: jest.fn().mockResolvedValue({
      uid: `STR-${new Date().getFullYear()}-001`,
      workflowId: 'wf-1',
      status: 'Queued',
      currentStepIndex: 0,
    }),
  })),
}));

jest.mock('../../../src/services/helpers/strap-formatting.helper', () => ({
  formatStrapResponse: jest.fn((s) => s),
}));

jest.mock('../../../src/services/helpers/strap-websocket.helper', () => ({
  broadcastStrapCreated: jest.fn(),
  broadcastStrapBatchCreated: jest.fn(),
}));

jest.mock('../../../src/services/helpers/strap-inventory.helper', () => ({
  checkInventoryAvailabilityWithTx: jest.fn().mockResolvedValue({ available: true }),
  formatMissingComponents: jest.fn().mockResolvedValue('Missing Component'),
  allocateComponents: jest.fn(),
}));

const mockTx = {
  strap: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn() },
  workflow: { findUnique: jest.fn() },
  component: { findUnique: jest.fn(), update: jest.fn() },
};

// Use current year for dynamic UID tests
const currentYear = new Date().getFullYear();

describe('Strap Creation Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateStrapUID', () => {
    it('should generate UID in format STR-YYYY-###', async () => {
      const { StrapRepository } = require('../../../src/repositories/strap.repository');
      StrapRepository.mockImplementation(() => ({
        getMaxUid: jest.fn().mockResolvedValue(null),
      }));
      mockTx.strap.findUnique.mockResolvedValue(null);

      const uid = await generateStrapUID(mockTx as any);

      expect(uid).toMatch(/^STR-\d{4}-\d{3}$/);
      expect(uid).toContain(currentYear.toString());
    });

    it('should increment UID from existing max', async () => {
      const { StrapRepository } = require('../../../src/repositories/strap.repository');
      StrapRepository.mockImplementation(() => ({
        getMaxUid: jest.fn().mockResolvedValue(`STR-${currentYear}-042`),
      }));
      mockTx.strap.findUnique.mockResolvedValue(null);

      const uid = await generateStrapUID(mockTx as any);

      expect(uid).toBe(`STR-${currentYear}-043`);
    });

    it('should retry on UID collision', async () => {
      const { StrapRepository } = require('../../../src/repositories/strap.repository');
      let callCount = 0;
      StrapRepository.mockImplementation(() => ({
        getMaxUid: jest.fn().mockResolvedValue(`STR-${currentYear}-001`),
      }));
      mockTx.strap.findUnique.mockImplementation(() => {
        callCount++;
        return callCount === 1 ? { uid: `STR-${currentYear}-002` } : null;
      });

      const uid = await generateStrapUID(mockTx as any);

      expect(uid).toBe(`STR-${currentYear}-002`);
    });

    it('should throw after max retries', async () => {
      const { StrapRepository } = require('../../../src/repositories/strap.repository');
      StrapRepository.mockImplementation(() => ({
        getMaxUid: jest.fn().mockResolvedValue(`STR-${currentYear}-001`),
      }));
      mockTx.strap.findUnique.mockResolvedValue({ uid: 'exists' });

      await expect(generateStrapUID(mockTx as any)).rejects.toThrow(AppError);
    });
  });

  describe('preAllocateComponents', () => {
    it('should aggregate components from all workflow steps', () => {
      const workflow: Partial<Workflow> = {
        id: 'wf-1',
        steps: [
          { id: 's1', requiredComponents: [{ componentId: 'comp-1', quantity: 2 }] },
          { id: 's2', requiredComponents: [{ componentId: 'comp-2', quantity: 3 }] },
        ] as any,
      };

      const result = preAllocateComponents(workflow as Workflow);

      expect(result).toHaveLength(2);
      expect(result.find((c) => c.componentId === 'comp-1')?.quantity).toBe(2);
      expect(result.find((c) => c.componentId === 'comp-2')?.quantity).toBe(3);
    });

    it('should sum quantities for duplicate components', () => {
      const workflow: Partial<Workflow> = {
        id: 'wf-1',
        steps: [
          { id: 's1', requiredComponents: [{ componentId: 'comp-1', quantity: 2 }] },
          { id: 's2', requiredComponents: [{ componentId: 'comp-1', quantity: 5 }] },
        ] as any,
      };

      const result = preAllocateComponents(workflow as Workflow);

      expect(result).toHaveLength(1);
      expect(result[0].quantity).toBe(7);
    });

    it('should skip PCB components', () => {
      const workflow: Partial<Workflow> = {
        id: 'wf-1',
        steps: [
          {
            id: 's1',
            requiredComponents: [
              { componentId: 'comp-1', quantity: 2 },
              { componentId: 'pcb-123', quantity: 1 },
            ],
          },
        ] as any,
      };

      const result = preAllocateComponents(workflow as Workflow);

      expect(result).toHaveLength(1);
      expect(result[0].componentId).toBe('comp-1');
    });

    it('should handle empty steps array', () => {
      const workflow: Partial<Workflow> = { id: 'wf-1', steps: [] as any };

      const result = preAllocateComponents(workflow as Workflow);

      expect(result).toHaveLength(0);
    });

    it('should handle nested steps structure', () => {
      const workflow: Partial<Workflow> = {
        id: 'wf-1',
        steps: { steps: [{ id: 's1', requiredComponents: [{ componentId: 'comp-1', quantity: 1 }] }] } as any,
      };

      const result = preAllocateComponents(workflow as Workflow);

      expect(result).toHaveLength(1);
    });
  });

  describe('createStrap', () => {
    const mockWorkflow = {
      id: 'wf-1',
      isActive: true,
      version: 1,
      steps: [],
    };

    beforeEach(() => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
      (prisma.$transaction as jest.Mock).mockImplementation((fn) => fn(mockTx));
      // Reset inventory mock to default (available: true) after clearAllMocks
      const { checkInventoryAvailabilityWithTx } = require('../../../src/services/helpers/strap-inventory.helper');
      checkInventoryAvailabilityWithTx.mockResolvedValue({ available: true });
      // Reset strap repository mock - return null so UID generation succeeds
      const { StrapRepository } = require('../../../src/repositories/strap.repository');
      StrapRepository.mockImplementation(() => ({
        getMaxUid: jest.fn().mockResolvedValue(null),
        createWithTransaction: jest.fn().mockResolvedValue({
          uid: `STR-${currentYear}-001`,
          workflowId: 'wf-1',
          status: 'Queued',
          currentStepIndex: 0,
        }),
      }));
      // Ensure mockTx.strap.findUnique returns null (no collision)
      mockTx.strap.findUnique.mockResolvedValue(null);
    });

    it('should create strap with Queued status', async () => {
      const result = await createStrap({ workflowId: 'wf-1' }, 'user-1');

      expect(result.status).toBe('Queued');
    });

    it('should throw if workflow not found', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(createStrap({ workflowId: 'wf-invalid' }, 'user-1')).rejects.toThrow('Workflow not found');
    });

    it('should throw if workflow is not active', async () => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue({ ...mockWorkflow, isActive: false });

      await expect(createStrap({ workflowId: 'wf-1' }, 'user-1')).rejects.toThrow('Workflow is not active');
    });

    it('should throw if insufficient inventory', async () => {
      const { checkInventoryAvailabilityWithTx } = require('../../../src/services/helpers/strap-inventory.helper');
      checkInventoryAvailabilityWithTx.mockResolvedValue({
        available: false,
        missing: [{ componentId: 'comp-1', shortfall: 5 }],
      });

      await expect(createStrap({ workflowId: 'wf-1' }, 'user-1')).rejects.toThrow('Insufficient inventory');
    });

    it('should broadcast WebSocket event on success', async () => {
      const { broadcastStrapCreated } = require('../../../src/services/helpers/strap-websocket.helper');

      await createStrap({ workflowId: 'wf-1' }, 'user-1');

      expect(broadcastStrapCreated).toHaveBeenCalledWith('wf-1', expect.any(Object));
    });
  });

  describe('createStrapBatch', () => {
    const mockWorkflow = {
      id: 'wf-1',
      isActive: true,
      version: 1,
      steps: [],
    };

    beforeEach(() => {
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue(mockWorkflow);
      (prisma.$transaction as jest.Mock).mockImplementation((fn) => fn(mockTx));
      // Reset inventory mock to default (available: true) after clearAllMocks
      const { checkInventoryAvailabilityWithTx } = require('../../../src/services/helpers/strap-inventory.helper');
      checkInventoryAvailabilityWithTx.mockResolvedValue({ available: true });
      // Reset strap repository mock - return null so UID generation succeeds
      const { StrapRepository } = require('../../../src/repositories/strap.repository');
      StrapRepository.mockImplementation(() => ({
        getMaxUid: jest.fn().mockResolvedValue(null),
        createWithTransaction: jest.fn().mockResolvedValue({
          uid: `STR-${currentYear}-001`,
          workflowId: 'wf-1',
          status: 'Queued',
          currentStepIndex: 0,
        }),
      }));
      // Ensure mockTx.strap.findUnique returns null (no collision)
      mockTx.strap.findUnique.mockResolvedValue(null);
    });

    it('should create multiple straps in batch', async () => {
      const result = await createStrapBatch({ workflowId: 'wf-1', quantity: 3 }, 'user-1');

      expect(result.totalCreated).toBe(3);
      expect(result.successful).toHaveLength(3);
    });

    it('should broadcast batch creation event', async () => {
      const { broadcastStrapBatchCreated } = require('../../../src/services/helpers/strap-websocket.helper');

      await createStrapBatch({ workflowId: 'wf-1', quantity: 2 }, 'user-1');

      expect(broadcastStrapBatchCreated).toHaveBeenCalledWith('wf-1', 2, expect.any(Array));
    });

    it('should check inventory for total batch quantity', async () => {
      const { checkInventoryAvailabilityWithTx } = require('../../../src/services/helpers/strap-inventory.helper');
      (prisma.workflow.findUnique as jest.Mock).mockResolvedValue({
        ...mockWorkflow,
        steps: [{ id: 's1', requiredComponents: [{ componentId: 'comp-1', quantity: 5 }] }],
      });

      await createStrapBatch({ workflowId: 'wf-1', quantity: 3 }, 'user-1');

      // Should check for 5 * 3 = 15 total quantity
      expect(checkInventoryAvailabilityWithTx).toHaveBeenCalledWith(
        expect.arrayContaining([expect.objectContaining({ quantity: 15 })]),
        expect.any(Object)
      );
    });
  });
});
