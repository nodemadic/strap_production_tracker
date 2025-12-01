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
  StrapComponentsResponse,
  ConsumedComponent,
  PreAllocatedComponent,
  BatchQueueStrapsRequest,
  BatchQueueStrapsResponse,
} from '@strap-tracker/shared/types';
import type { Server as SocketIOServer } from 'socket.io';
import { formatStrapResponse, formatStrapForKanban } from './helpers/strap-formatting.helper';
import { FormulaEvaluationService } from './workflow-validation/formula-evaluation.service';
import { broadcastStrapMoved } from './helpers/strap-websocket.helper';
import { validateStepIndex } from './helpers/strap-validation.helper';

// ============================================================================
// WebSocket Server Management
// ============================================================================

let ioInstance: SocketIOServer | null = null;

/**
 * Set the WebSocket server instance
 * Called from index.ts after initialization
 */
export function setWebSocketServer(io: SocketIOServer) {
  ioInstance = io;
}

/**
 * Get the WebSocket server instance
 */
export function getWebSocketServer(): SocketIOServer | null {
  return ioInstance;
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
      // Only consume if the step type is ResourceConsumption (matching completeStep behavior)
      if (toStep > fromStep) {
        const currentStep = steps[fromStep];
        const hasRequiredComponents = currentStep.requiredComponents && currentStep.requiredComponents.length > 0;
        const hasConditionalComponents = (currentStep as any).conditionalComponents &&
                                          (currentStep as any).conditionalComponents.length > 0;

        logger.info(`moveStrapToStep: checking consumption`, {
          uid,
          fromStep,
          toStep,
          stepName: currentStep.name,
          stepType: currentStep.type,
          hasRequiredComponents,
          hasConditionalComponents,
          conditionalComponentsLength: (currentStep as any).conditionalComponents?.length || 0,
          strapSize: strap.size,
        });

        if (currentStep.type === 'ResourceConsumption' && (hasRequiredComponents || hasConditionalComponents)) {
          // Build context for conditional component evaluation
          const consumptionContext: Record<string, any> = {
            size: strap.size,
            productLine: workflowSnapshot.productLine,
          };

          const inventoryService = await import('./inventory.service');
          await inventoryService.consumeStepResources(
            currentStep,
            strap.uid,
            undefined, // no consumption overrides during drag
            tx,
            userId, // pass userId for inventory adjustment record
            consumptionContext // pass context for conditional component evaluation
          );

          // Update strap's components array to mark required components as consumed
          const strapComponents = (strap.components as any[]) || [];
          for (const req of currentStep.requiredComponents || []) {
            if (req.consumeOnComplete) {
              const component = strapComponents.find((c: any) => c.componentId === req.componentId);
              if (component) {
                component.consumedAt = new Date();
              }
            }
          }

          // Also mark conditional components as consumed if their condition matches
          const formulaService = new FormulaEvaluationService();
          for (const cc of (currentStep as any).conditionalComponents || []) {
            if (cc.consumeOnComplete && formulaService.shouldConsumeComponent(cc.condition, consumptionContext)) {
              const component = strapComponents.find((c: any) => c.componentId === cc.componentId);
              if (component) {
                component.consumedAt = new Date();
              } else {
                // Add the conditional component to the strap's components array
                strapComponents.push({
                  componentId: cc.componentId,
                  quantity: typeof cc.quantity === 'number' ? cc.quantity : 1,
                  consumedAt: new Date(),
                });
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
    if (ioInstance) {
      broadcastStrapMoved(ioInstance, strap.workflowId, uid, fromStep, toStep, userId);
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
  return _scrapStrap(uid, reason, salvagePCB, userId, ioInstance, salvageComponentIds, notes, tx);
}

export async function bulkScrapStraps(
  strapUids: string[],
  reason: string,
  salvagePCB: boolean,
  userId: string,
  notes?: string
) {
  return _bulkScrapStraps(strapUids, reason, salvagePCB, userId, ioInstance, notes);
}

export async function unscrapStrap(
  uid: string,
  reason: string,
  userId: string
): Promise<Strap> {
  return _unscrapStrap(uid, reason, userId, ioInstance);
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
  return _completeStrap(uid, qualityCheckConfirmed, verifiedBy, ioInstance, notes);
}

export async function quarantineStrap(
  uid: string,
  reason: string,
  issueDescription: string,
  quarantinedBy: string,
  salvagedPcb?: boolean
): Promise<Strap> {
  return _quarantineStrap(uid, reason, issueDescription, quarantinedBy, ioInstance, salvagedPcb);
}

export { getFinishedInventory };

// ============================================================================
// Story 5.6: Kanban Enhancements - Component Details (AC #4)
// ============================================================================

/**
 * Get Strap Components
 * Story 5.6: Kanban Enhancements - AC #4
 * Retrieves consumed and pre-allocated components for a strap
 * Includes conditional components based on strap properties (size, productLine)
 */
export async function getStrapComponents(uid: string): Promise<StrapComponentsResponse> {
  try {
    // Fetch strap with workflow and PCB data
    const strap = await prisma.strap.findUnique({
      where: { uid },
      include: {
        pcb: {
          select: {
            serialNumber: true,
            status: true,
            createdAt: true, // Using createdAt as proxy for assignment time
          },
        },
      },
    });

    if (!strap) {
      throw new AppError('STRAP_NOT_FOUND', 404);
    }

    // Parse workflow snapshot to get steps
    const workflowSnapshot = strap.workflowSnapshot as unknown as Workflow;
    const steps = workflowSnapshot.steps || [];
    const currentStepName = steps[strap.currentStepIndex]?.name || 'Unknown';

    // Build context for evaluating conditional components
    const evaluationContext: Record<string, any> = {
      size: strap.size,
      productLine: workflowSnapshot.productLine,
    };

    // Initialize formula service for conditional evaluation
    const formulaService = new FormulaEvaluationService();

    // Parse strap components (already consumed/allocated)
    const strapComponents = (strap.components as any[]) || [];

    // Collect all component IDs we need to look up (from strap + workflow steps)
    const allComponentIds = new Set<string>();
    strapComponents.forEach((c) => allComponentIds.add(c.componentId));

    // Build a map of componentId to step info from workflow steps (required + conditional)
    const componentStepMap = new Map<string, { stepName: string; quantity: number }>();

    for (const step of steps) {
      // Process required components
      if (step.requiredComponents) {
        for (const req of step.requiredComponents) {
          if (req.componentId) {
            allComponentIds.add(req.componentId);
            componentStepMap.set(req.componentId, {
              stepName: step.name,
              quantity: typeof req.quantity === 'number' ? req.quantity : 1,
            });
          }
        }
      }

      // Process conditional components - evaluate conditions against strap context
      if ((step as any).conditionalComponents) {
        for (const cc of (step as any).conditionalComponents) {
          if (cc.componentId) {
            // Evaluate if this conditional component applies to this strap
            const shouldInclude = formulaService.shouldConsumeComponent(
              cc.condition,
              evaluationContext
            );

            if (shouldInclude) {
              allComponentIds.add(cc.componentId);
              // Only set if not already set (required takes precedence)
              if (!componentStepMap.has(cc.componentId)) {
                componentStepMap.set(cc.componentId, {
                  stepName: step.name,
                  quantity: typeof cc.quantity === 'number' ? cc.quantity : 1,
                });
              }
            }
          }
        }
      }
    }

    // Fetch component names from DB
    const componentIdsArray = Array.from(allComponentIds);
    const components = await prisma.component.findMany({
      where: { id: { in: componentIdsArray } },
      select: { id: true, name: true },
    });
    const componentNameMap = new Map(components.map((c) => [c.id, c.name]));

    // Separate consumed and pre-allocated components
    const consumed: ConsumedComponent[] = [];
    const preAllocated: PreAllocatedComponent[] = [];

    // Track which components are already in the strap's components list
    const strapComponentIds = new Set(strapComponents.map((c) => c.componentId));

    // Process components already on the strap
    for (const strapComp of strapComponents) {
      const componentName = componentNameMap.get(strapComp.componentId) || 'Unknown Component';
      const stepInfo = componentStepMap.get(strapComp.componentId);
      const stepName = stepInfo?.stepName || 'Unknown Step';

      if (strapComp.consumedAt) {
        consumed.push({
          componentName,
          quantity: strapComp.quantity,
          consumedAt: new Date(strapComp.consumedAt),
          stepName,
        });
      } else {
        preAllocated.push({
          componentName,
          quantity: strapComp.quantity,
          stepName,
        });
      }
    }

    // Add conditional components that apply but aren't yet in the strap's components
    // These are future steps' conditional components that match the strap's context
    for (const [componentId, stepInfo] of componentStepMap.entries()) {
      if (!strapComponentIds.has(componentId)) {
        const componentName = componentNameMap.get(componentId) || 'Unknown Component';
        preAllocated.push({
          componentName,
          quantity: stepInfo.quantity,
          stepName: stepInfo.stepName,
        });
      }
    }

    // Build response
    const response: StrapComponentsResponse = {
      strapUid: strap.uid,
      workflowName: workflowSnapshot.name,
      currentStep: currentStepName,
      consumed,
      preAllocated,
    };

    // Add PCB data if assigned
    if (strap.pcb) {
      response.pcb = {
        serialNumber: strap.pcb.serialNumber,
        status: strap.pcb.status,
        assignedAt: strap.pcb.createdAt, // Using createdAt as proxy
      };
    }

    return response;
  } catch (error) {
    logger.error('Error fetching strap components:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to fetch strap components', 500);
  }
}

// ============================================================================
// Story 5.6: Kanban Enhancements - Batch Queue (AC #9)
// ============================================================================

/**
 * Batch Queue Straps
 * Story 5.6: Kanban Enhancements - AC #9
 * Creates multiple straps in Queued status to meet order demand
 */
export async function batchQueueStraps(
  request: BatchQueueStrapsRequest,
  userId: string
): Promise<BatchQueueStrapsResponse> {
  const { workflowId, quantity, priority = 'Normal', notes } = request;

  try {
    // Validate quantity
    if (quantity < 1 || quantity > 100) {
      throw new AppError('Quantity must be between 1 and 100', 400);
    }

    // Get the workflow
    const workflow = await prisma.workflow.findUnique({
      where: { id: workflowId },
    });

    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    if (!workflow.isActive) {
      throw new AppError('Cannot create straps from inactive workflow', 400);
    }

    // Generate UIDs and create straps
    const strapUids: string[] = [];
    const currentDate = new Date();

    // Use a transaction for atomicity
    await prisma.$transaction(async (tx) => {
      // Get the highest existing UID for this workflow prefix
      const prefix = getWorkflowPrefix(workflow.productLine);
      const year = currentDate.getFullYear().toString().slice(-2);
      const month = (currentDate.getMonth() + 1).toString().padStart(2, '0');

      const latestStrap = await tx.strap.findFirst({
        where: {
          uid: {
            startsWith: `${prefix}${year}${month}`,
          },
        },
        orderBy: { uid: 'desc' },
        select: { uid: true },
      });

      let counter = 1;
      if (latestStrap) {
        const match = latestStrap.uid.match(/\d{5}$/);
        if (match) {
          counter = parseInt(match[0], 10) + 1;
        }
      }

      // Create straps
      for (let i = 0; i < quantity; i++) {
        const uid = `${prefix}${year}${month}${(counter + i).toString().padStart(5, '0')}`;
        strapUids.push(uid);

        await tx.strap.create({
          data: {
            uid,
            workflowId: workflow.id,
            workflowVersion: workflow.version,
            workflowSnapshot: workflow as any,
            currentStepIndex: 0,
            status: 'Queued',
            priority: priority as any,
            components: [],
            stepHistory: [{
              stepIndex: 0,
              startedAt: currentDate,
              completedAt: null,
              completedBy: null,
              notes: notes || 'Batch queued to meet order demand',
            }],
            productionNotes: notes || 'Batch queued to meet order demand',
            startedAt: currentDate,
            createdBy: userId,
          },
        });
      }
    });

    logger.info(`Batch queued ${quantity} straps for workflow ${workflow.name}`, {
      workflowId,
      strapUids,
      userId,
    });

    return {
      queuedCount: strapUids.length,
      strapUids,
      workflowName: workflow.name,
    };
  } catch (error) {
    logger.error('Error batch queuing straps:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to batch queue straps', 500);
  }
}

/**
 * Helper to get workflow prefix from product line
 */
function getWorkflowPrefix(productLine: string): string {
  switch (productLine) {
    case 'Respiration':
      return 'RS';
    case 'Blast':
      return 'BL';
    case 'Internal':
      return 'IN';
    default:
      return 'ST';
  }
}
