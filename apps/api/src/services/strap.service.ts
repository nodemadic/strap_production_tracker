/**
 * Strap Service - Thin Coordinator
 * Story 4.1: Kanban Board Interface - Tasks 2, 3, 4
 * Story 4.2: Strap Creation and Initialization
 *
 * This service acts as a coordinator, delegating to specialized services:
 * - strap-creation.service.ts: Strap creation logic
 * - strap-pcb.service.ts: PCB assignment logic
 * - strap-scrap.service.ts: Scrap operations
 * - strap-step.service.ts: Step operations
 * - strap-completion.service.ts: Completion and quarantine logic
 */

import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import {
  Strap,
  KanbanData,
  KanbanFilters,
  MoveStrapResponse,
  Workflow,
} from '@strap-tracker/shared/types';
import type { WebSocketBroadcaster } from '../websocket/broadcaster.interface';
import { formatStrapResponse, formatStrapForKanban } from './helpers/strap-formatting.helper';
import { broadcastStrapMoved } from './helpers/strap-websocket.helper';
import { validateStepIndex } from './helpers/strap-validation.helper';

// ============================================================================
// WebSocket Broadcaster Management
// ============================================================================

let broadcasterInstance: WebSocketBroadcaster | null = null;

/**
 * Set the WebSocket broadcaster instance
 * Called from index.ts after initialization
 */
export function setBroadcaster(broadcaster: WebSocketBroadcaster) {
  broadcasterInstance = broadcaster;
}

/**
 * Get the WebSocket broadcaster instance
 */
export function getBroadcaster(): WebSocketBroadcaster | null {
  return broadcasterInstance;
}

// ============================================================================
// Core Kanban Operations
// ============================================================================

/**
 * Get Kanban Board Data
 * Task 2: AC #1, #2, #6
 * Retrieves straps grouped by workflow step with filtering
 */
export async function getKanbanData(
  workflowId: string,
  filters?: KanbanFilters
): Promise<KanbanData> {
  try {
    // Get workflow details
    const workflow = await prisma.workflow.findUnique({
      where: { id: workflowId },
    });

    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    // Build where clause for filtering
    const whereClause: any = {
      workflowId,
    };

    // Apply filters
    if (filters?.productLine) {
      whereClause.workflow = {
        productLine: filters.productLine,
      };
    }

    if (filters?.dateRange) {
      whereClause.startedAt = {
        gte: filters.dateRange.start,
        lte: filters.dateRange.end,
      };
    }

    if (filters?.assignedTo) {
      whereClause.assignedTo = filters.assignedTo;
    }

    if (filters?.status && filters.status.length > 0) {
      whereClause.status = {
        in: filters.status,
      };
    }

    if (filters?.priority && filters.priority.length > 0) {
      whereClause.priority = {
        in: filters.priority,
      };
    }

    // Size filter
    if (filters?.size) {
      whereClause.size = filters.size;
    }

    // Fetch straps with filtering, including PCB relation for display
    const straps = await prisma.strap.findMany({
      where: whereClause,
      include: {
        pcb: true, // Include PCB data for cards that have PCBs assigned
      },
      orderBy: [{ priority: 'desc' }, { startedAt: 'asc' }],
    });

    // Parse workflow steps
    const steps = (workflow.steps as any[]) || [];

    // Group straps by step index
    const columns = steps.map((step, index) => {
      const stepStraps = straps.filter((s) => s.currentStepIndex === index);

      return {
        stepIndex: index,
        stepName: step.name,
        straps: stepStraps.map((s) => formatStrapForKanban(s)) as Strap[],
        strapCount: stepStraps.length,
      };
    });

    return {
      workflowId: workflow.id,
      workflowName: workflow.name,
      columns,
    };
  } catch (error) {
    logger.error('Error fetching kanban data:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to fetch kanban data', 500);
  }
}

/**
 * Move Strap to Different Step
 * Task 3: AC #3
 * Validates and moves strap to target step with history tracking
 */
export async function moveStrapToStep(
  uid: string,
  toStep: number,
  notes: string | undefined,
  userId: string
): Promise<MoveStrapResponse> {
  try {
    // Get strap with current workflow
    const strap = await prisma.strap.findUnique({
      where: { uid },
    });

    if (!strap) {
      throw new AppError('Strap not found', 404);
    }

    // Parse workflow snapshot to validate step
    const workflowSnapshot = strap.workflowSnapshot as unknown as Workflow;
    const steps = workflowSnapshot.steps || [];

    // Validate step index
    validateStepIndex(toStep, workflowSnapshot);

    const targetStep = steps[toStep];
    const fromStep = strap.currentStepIndex;

    // Check if target step requires PCB assignment
    const requiresPCB = targetStep.type === 'PCBAssignment' && !strap.pcbId;
    let availablePCBs = undefined;

    if (requiresPCB) {
      // Fetch available PCBs (only those not currently assigned)
      const pcbs = await prisma.pCB.findMany({
        where: {
          status: 'Available',
          currentStrapId: null,
        },
        take: 10,
      });

      availablePCBs = pcbs.map((p) => ({
        id: p.id,
        serialNumber: p.serialNumber,
        componentId: p.componentId,
        status: p.status as any,
        firmwareVersion: p.firmwareVersion,
        testStatus: p.testStatus as any,
        testResults: p.testResults as any,
        currentStrapId: p.currentStrapId,
        quarantineReason: p.quarantineReason,
        history: p.history as any,
        notes: p.notes,
        flashedAt: p.flashedAt,
        flashedBy: p.flashedBy,
        testedAt: p.testedAt,
        testedBy: p.testedBy,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        createdBy: p.createdBy,
        updatedBy: p.updatedBy,
      }));
    }

    // Use transaction for atomic update
    const updatedStrap = await prisma.$transaction(async (tx) => {
      // Complete current step in history
      const stepHistory = (strap.stepHistory as any[]) || [];
      if (stepHistory.length > 0) {
        const currentHistory = stepHistory[stepHistory.length - 1];
        if (!currentHistory.completedAt) {
          currentHistory.completedAt = new Date();
          currentHistory.completedBy = userId;
          if (notes) {
            currentHistory.notes = notes;
          }
        }
      }

      // Consume components from the step we're leaving (if moving forward)
      if (toStep > fromStep) {
        const currentStep = steps[fromStep];
        if (currentStep.requiredComponents && currentStep.requiredComponents.length > 0) {
          const inventoryService = await import('./inventory.service');
          await inventoryService.consumeStepResources(
            currentStep,
            strap.uid,
            undefined, // no consumption overrides during drag
            tx,
            userId // pass userId for inventory adjustment record
          );

          // Update strap's components array to mark as consumed
          const strapComponents = (strap.components as any[]) || [];
          for (const req of currentStep.requiredComponents) {
            if (req.consumeOnComplete) {
              const component = strapComponents.find(c => c.componentId === req.componentId);
              if (component) {
                component.consumedAt = new Date();
              }
            }
          }
        }
      }

      // Add new step to history
      stepHistory.push({
        stepIndex: toStep,
        startedAt: new Date(),
        completedAt: null,
        completedBy: null,
        notes: null,
      });

      // Update strap (include updated components if consumed)
      const strapComponents = (strap.components as any[]) || [];
      const updated = await tx.strap.update({
        where: { uid },
        data: {
          currentStepIndex: toStep,
          stepHistory: stepHistory as any,
          components: strapComponents as any,
          updatedAt: new Date(),
        },
      });

      return updated;
    });

    logger.info(`Strap ${uid} moved from step ${fromStep} to step ${toStep} by user ${userId}`);

    // Broadcast WebSocket event if available
    if (broadcasterInstance) {
      broadcastStrapMoved(broadcasterInstance, strap.workflowId, uid, fromStep, toStep, userId);
    }

    return {
      strap: formatStrapResponse(updatedStrap),
      requiresPCB,
      availablePCBs: availablePCBs as any,
    };
  } catch (error) {
    logger.error('Error moving strap:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to move strap', 500);
  }
}

/**
 * Get strap by UID with lock for update
 */
export async function getByIdForUpdate(
  uid: string,
  tx?: any
): Promise<any> {
  try {
    const client = tx || prisma;

    const strap = await client.strap.findUnique({
      where: { uid },
      include: {
        workflow: true,
        pcb: true,
      },
    });

    if (!strap) {
      throw new AppError(`Strap ${uid} not found`, 404);
    }

    return strap;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    logger.error('Error getting strap for update', { error, uid });
    throw new AppError('Failed to get strap', 500);
  }
}

// ============================================================================
// Re-exports from Specialized Services
// ============================================================================

// Strap Creation Service
export {
  generateStrapUID,
  preAllocateComponents,
  createStrap,
  createStrapBatch,
} from './strap-creation.service';

// PCB Assignment Service
export {
  assignPCB,
  bulkAssignPCBs,
  getAvailablePCBs,
} from './strap-pcb.service';

// Inventory Helper Re-exports (for backwards compatibility)
export { checkInventoryAvailability, checkInventoryAvailabilityWithTx } from './helpers/strap-inventory.helper';

// Scrap Operations Service
import {
  scrapStrap as _scrapStrap,
  bulkScrapStraps as _bulkScrapStraps,
  unscrapStrap as _unscrapStrap,
} from './strap-scrap.service';

export async function scrapStrap(
  uid: string,
  reason: string,
  salvagePCB: boolean,
  userId: string,
  salvageComponentIds?: string[],
  notes?: string,
  tx?: any
): Promise<Strap> {
  return _scrapStrap(uid, reason, salvagePCB, userId, broadcasterInstance, salvageComponentIds, notes, tx);
}

export async function bulkScrapStraps(
  strapUids: string[],
  reason: string,
  salvagePCB: boolean,
  userId: string,
  notes?: string
) {
  return _bulkScrapStraps(strapUids, reason, salvagePCB, userId, broadcasterInstance, notes);
}

export async function unscrapStrap(
  uid: string,
  reason: string,
  userId: string
): Promise<Strap> {
  return _unscrapStrap(uid, reason, userId, broadcasterInstance);
}

// Step Operations Service
export {
  completeStep,
  blockStrap,
  unblockStrap,
  skipStep,
  undoStep,
} from './strap-step.service';

// Completion Service
import {
  completeStrap as _completeStrap,
  quarantineStrap as _quarantineStrap,
  getFinishedInventory,
} from './strap-completion.service';

export async function completeStrap(
  uid: string,
  qualityCheckConfirmed: boolean,
  verifiedBy: string,
  notes?: string
): Promise<Strap> {
  return _completeStrap(uid, qualityCheckConfirmed, verifiedBy, broadcasterInstance, notes);
}

export async function quarantineStrap(
  uid: string,
  reason: string,
  issueDescription: string,
  quarantinedBy: string,
  salvagedPcb?: boolean
): Promise<Strap> {
  return _quarantineStrap(uid, reason, issueDescription, quarantinedBy, broadcasterInstance, salvagedPcb);
}

export { getFinishedInventory };
