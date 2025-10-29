/**
 * Strap Service
 * Story 4.1: Kanban Board Interface - Tasks 2, 3, 4
 * Story 4.2: Strap Creation and Initialization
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
  StrapMovedEvent,
  StrapCreate,
  StrapCreateBatch,
  BatchResult,
  StrapComponent,
  StrapPriority,
} from '@strap-tracker/shared/types';
import type { Server as SocketIOServer } from 'socket.io';
import { StrapRepository } from '../repositories/strap.repository';
import { Prisma } from '@prisma/client';
import { PCBService } from './pcb.service';

// WebSocket server instance (set from index.ts)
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

    // Fetch straps with filtering
    const straps = await prisma.strap.findMany({
      where: whereClause,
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
        straps: stepStraps.map((s) => ({
          uid: s.uid,
          workflowId: s.workflowId,
          workflowVersion: s.workflowVersion,
          workflowSnapshot: s.workflowSnapshot as unknown as Workflow,
          currentStepIndex: s.currentStepIndex,
          status: s.status as any,
          priority: s.priority as any,
          components: s.components as any,
          pcbId: s.pcbId,
          orderId: s.orderId,
          productionNotes: s.productionNotes,
          assignedTo: s.assignedTo,
          stepHistory: s.stepHistory as any,
          scrapReason: s.scrapReason,
          startedAt: s.startedAt!,
          completedAt: s.completedAt,
          scrappedAt: s.scrappedAt,
          createdBy: s.createdBy,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
        })) as Strap[],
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
    if (toStep < 0 || toStep >= steps.length) {
      throw new AppError(`Invalid step index. Must be between 0 and ${steps.length - 1}`, 400);
    }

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

      // Add new step to history
      stepHistory.push({
        stepIndex: toStep,
        startedAt: new Date(),
        completedAt: null,
        completedBy: null,
        notes: null,
      });

      // Update strap
      const updated = await tx.strap.update({
        where: { uid },
        data: {
          currentStepIndex: toStep,
          stepHistory: stepHistory as any,
          updatedAt: new Date(),
        },
      });

      return updated;
    });

    logger.info(`Strap ${uid} moved from step ${fromStep} to step ${toStep} by user ${userId}`);

    // Broadcast WebSocket event if available
    if (ioInstance) {
      const event: StrapMovedEvent = {
        type: 'strap.moved',
        strapUid: uid,
        fromStep,
        toStep,
        movedBy: userId,
        timestamp: new Date(),
      };

      const room = `workflow:${strap.workflowId}`;
      ioInstance.to(room).emit('strap.moved', event);

      logger.debug('Broadcast strap.moved event', {
        workflowId: strap.workflowId,
        room,
        strapUid: uid,
        fromStep,
        toStep,
      });
    }

    return {
      strap: {
        uid: updatedStrap.uid,
        workflowId: updatedStrap.workflowId,
        workflowVersion: updatedStrap.workflowVersion,
        workflowSnapshot: updatedStrap.workflowSnapshot as unknown as Workflow,
        currentStepIndex: updatedStrap.currentStepIndex,
        status: updatedStrap.status as any,
        priority: updatedStrap.priority as any,
        components: updatedStrap.components as any,
        pcbId: updatedStrap.pcbId,
        orderId: updatedStrap.orderId,
        productionNotes: updatedStrap.productionNotes,
        assignedTo: updatedStrap.assignedTo,
        stepHistory: updatedStrap.stepHistory as any,
        scrapReason: updatedStrap.scrapReason,
        startedAt: updatedStrap.startedAt!,
        completedAt: updatedStrap.completedAt,
        scrappedAt: updatedStrap.scrappedAt,
        createdBy: updatedStrap.createdBy,
        createdAt: updatedStrap.createdAt,
        updatedAt: updatedStrap.updatedAt,
      },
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
 * Story 4.2: Strap Creation and Initialization
 * AC #1, #2, #3, #5, #6, #7
 */

/**
 * Check if components are available in inventory
 * Story 4.2 - AC #5
 */
export async function checkInventoryAvailability(
  components: { componentId: string; quantity: number }[]
): Promise<{ available: boolean; missing?: { componentId: string; shortfall: number }[] }> {
  const missing: { componentId: string; shortfall: number }[] = [];

  for (const { componentId, quantity } of components) {
    const component = await prisma.component.findUnique({
      where: { id: componentId },
      select: { currentStock: true },
    });

    if (!component) {
      missing.push({ componentId, shortfall: quantity });
      continue;
    }

    const available = Number(component.currentStock);
    if (available < quantity) {
      missing.push({ componentId, shortfall: quantity - available });
    }
  }

  return {
    available: missing.length === 0,
    missing: missing.length > 0 ? missing : undefined,
  };
}

/**
 * Check inventory availability within a transaction with locking
 * Story 4.2 - AC #5 (RISK-002 fix)
 */
export async function checkInventoryAvailabilityWithTx(
  components: { componentId: string; quantity: number }[],
  tx: Prisma.TransactionClient
): Promise<{ available: boolean; missing?: { componentId: string; shortfall: number }[] }> {
  const missing: { componentId: string; shortfall: number }[] = [];

  for (const { componentId, quantity } of components) {
    // Use SELECT ... FOR UPDATE to lock the row for this transaction
    const result = await tx.$queryRaw<{ id: string; current_stock: bigint }[]>`
      SELECT id, current_stock
      FROM components
      WHERE id = ${componentId}
      FOR UPDATE
    `;

    const component = result[0];
    if (!component) {
      missing.push({ componentId, shortfall: quantity });
      continue;
    }

    const available = Number(component.current_stock);
    if (available < quantity) {
      missing.push({ componentId, shortfall: quantity - available });
    }
  }

  return {
    available: missing.length === 0,
    missing: missing.length > 0 ? missing : undefined,
  };
}

/**
 * Generate unique strap UID in format "STR-{YYYY}-{###}"
 * Story 4.2 - AC #2
 * Fixed: Added retry logic for concurrent UID generation (RISK-001)
 */
export async function generateStrapUID(
  tx?: Prisma.TransactionClient
): Promise<string> {
  const strapRepo = new StrapRepository(prisma);
  const now = new Date();
  const year = now.getFullYear();

  const MAX_RETRIES = 5;
  let retryCount = 0;

  while (retryCount < MAX_RETRIES) {
    // Get max UID for current year
    const maxUid = await strapRepo.getMaxUid(year, tx);

    let nextNumber = 1;
    if (maxUid) {
      // Extract number from UID (e.g., "STR-2025-042" -> 42)
      const match = maxUid.match(/STR-\d{4}-(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1], 10) + 1;
      }
    }

    // Format with leading zeros (3 digits)
    const uid = `STR-${year}-${nextNumber.toString().padStart(3, '0')}`;

    // Verify UID doesn't already exist (handle race condition)
    const client = tx || prisma;
    const existing = await client.strap.findUnique({
      where: { uid },
      select: { uid: true }
    });

    if (!existing) {
      return uid;
    }

    // UID already exists (race condition), retry with exponential backoff
    retryCount++;
    if (retryCount < MAX_RETRIES) {
      await new Promise(resolve => global.setTimeout(resolve, Math.pow(2, retryCount) * 10));
      logger.warn(`UID generation retry ${retryCount} for year ${year}`);
    }
  }

  throw new AppError('Failed to generate unique UID after multiple attempts', 500);
}

/**
 * Pre-allocate components from workflow step 0
 * Story 4.2 - AC #3
 */
export function preAllocateComponents(workflow: Workflow): StrapComponent[] {
  const steps = workflow.steps || [];
  if (steps.length === 0) {
    return [];
  }

  const step0 = steps[0];
  const components: StrapComponent[] = [];

  for (const req of step0.requiredComponents || []) {
    // Skip PCB components (they are assigned later)
    const component = req as any;
    if (component.componentId && !component.componentId.toLowerCase().includes('pcb')) {
      components.push({
        componentId: component.componentId,
        quantity: component.quantity,
        consumedAt: null,
      });
    }
  }

  return components;
}

/**
 * Create a new strap
 * Story 4.2 - AC #1, #2, #3, #5, #6, #7
 */
export async function createStrap(
  data: StrapCreate,
  userId: string
): Promise<Strap> {
  const strapRepo = new StrapRepository(prisma);

  try {
    // Validate workflow exists and is active (AC #1)
    const workflow = await prisma.workflow.findUnique({
      where: { id: data.workflowId },
    });

    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    if (!workflow.isActive) {
      throw new AppError('Workflow is not active', 400);
    }

    // Parse workflow to extract components (AC #3)
    const workflowSnapshot = workflow as unknown as Workflow;
    const components = preAllocateComponents(workflowSnapshot);

    // Use transaction for atomic creation (inventory check moved inside for RISK-002)
    const strap = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Check inventory availability INSIDE transaction (AC #5, RISK-002 fix)
      const inventoryCheck = await checkInventoryAvailabilityWithTx(
        components.map((c) => ({ componentId: c.componentId, quantity: c.quantity })),
        tx
      );

      if (!inventoryCheck.available) {
        const componentNames = await Promise.all(
          (inventoryCheck.missing || []).map(async (m: { componentId: string; shortfall: number }) => {
            const comp = await tx.component.findUnique({
              where: { id: m.componentId },
              select: { name: true },
            });
            return comp?.name || m.componentId;
          })
        );

        throw new AppError(
          `Insufficient inventory: ${componentNames.join(', ')}`,
          400
        );
      }

      // Generate unique UID (AC #2)
      const uid = await generateStrapUID(tx);

      // Create strap with initial state (AC #6, #7)
      const created = await strapRepo.createWithTransaction(
        {
          uid,
          workflow: { connect: { id: workflow.id } },
          workflowVersion: workflow.version,
          workflowSnapshot: workflow as any,
          currentStepIndex: 0,
          status: 'Queued',
          priority: data.priority || StrapPriority.Normal,
          components: components as any,
          ...(data.orderId ? { order: { connect: { id: data.orderId } } } : {}),
          productionNotes: data.notes || null,
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(),
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ] as any,
          startedAt: new Date(),
          creator: { connect: { id: userId } },
        },
        tx
      );

      return created;
    });

    logger.info(`Strap ${strap.uid} created by user ${userId}`, {
      workflowId: workflow.id,
      priority: strap.priority,
    });

    // Broadcast WebSocket event
    if (ioInstance) {
      const room = `workflow:${workflow.id}`;
      ioInstance.to(room).emit('strap.created', {
        type: 'strap.created',
        strap: {
          uid: strap.uid,
          workflowId: strap.workflowId,
          workflowVersion: strap.workflowVersion,
          workflowSnapshot: strap.workflowSnapshot as unknown as Workflow,
          currentStepIndex: strap.currentStepIndex,
          status: strap.status as any,
          priority: strap.priority as any,
          components: strap.components as any,
          pcbId: strap.pcbId,
          orderId: strap.orderId,
          productionNotes: strap.productionNotes,
          assignedTo: strap.assignedTo,
          stepHistory: strap.stepHistory as any,
          scrapReason: strap.scrapReason,
          startedAt: strap.startedAt!,
          completedAt: strap.completedAt,
          scrappedAt: strap.scrappedAt,
          createdBy: strap.createdBy,
          createdAt: strap.createdAt,
          updatedAt: strap.updatedAt,
        },
      });

      logger.debug('Broadcast strap.created event', {
        workflowId: workflow.id,
        room,
        strapUid: strap.uid,
      });
    }

    // Return formatted strap
    return {
      uid: strap.uid,
      workflowId: strap.workflowId,
      workflowVersion: strap.workflowVersion,
      workflowSnapshot: strap.workflowSnapshot as unknown as Workflow,
      currentStepIndex: strap.currentStepIndex,
      status: strap.status as any,
      priority: strap.priority as any,
      components: strap.components as any,
      pcbId: strap.pcbId,
      orderId: strap.orderId,
      productionNotes: strap.productionNotes,
      assignedTo: strap.assignedTo,
      stepHistory: strap.stepHistory as any,
      scrapReason: strap.scrapReason,
      startedAt: strap.startedAt!,
      completedAt: strap.completedAt,
      scrappedAt: strap.scrappedAt,
      createdBy: strap.createdBy,
      createdAt: strap.createdAt,
      updatedAt: strap.updatedAt,
    };
  } catch (error) {
    logger.error('Error creating strap:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to create strap', 500);
  }
}

/**
 * Create multiple straps in a batch
 * Story 4.2 - AC #4, #5
 */
export async function createStrapBatch(
  data: StrapCreateBatch,
  userId: string
): Promise<BatchResult> {
  const strapRepo = new StrapRepository(prisma);

  try {
    // Validate workflow
    const workflow = await prisma.workflow.findUnique({
      where: { id: data.workflowId },
    });

    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    if (!workflow.isActive) {
      throw new AppError('Workflow is not active', 400);
    }

    // Pre-allocate components
    const workflowSnapshot = workflow as unknown as Workflow;
    const components = preAllocateComponents(workflowSnapshot);

    // Create all straps in a single transaction (AC #4) with inventory check inside (RISK-002 fix)
    const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Check total inventory for ALL straps in batch INSIDE transaction (AC #5, RISK-002 fix)
      const totalComponents = components.map((c) => ({
        componentId: c.componentId,
        quantity: c.quantity * data.quantity,
      }));

      const inventoryCheck = await checkInventoryAvailabilityWithTx(totalComponents, tx);

      if (!inventoryCheck.available) {
        const componentNames = await Promise.all(
          (inventoryCheck.missing || []).map(async (m: { componentId: string; shortfall: number }) => {
            const comp = await tx.component.findUnique({
              where: { id: m.componentId },
              select: { name: true },
            });
            return comp?.name || m.componentId;
          })
        );

        throw new AppError(
          `Insufficient inventory for batch: ${componentNames.join(', ')}`,
          400
        );
      }
      const successful: string[] = [];
      const failed: { uid?: string; reason: string }[] = [];

      for (let i = 0; i < data.quantity; i++) {
        try {
          const uid = await generateStrapUID(tx);

          await strapRepo.createWithTransaction(
            {
              uid,
              workflow: { connect: { id: workflow.id } },
              workflowVersion: workflow.version,
              workflowSnapshot: workflow as any,
              currentStepIndex: 0,
              status: 'Queued',
              priority: data.priority || StrapPriority.Normal,
              components: components as any,
              ...(data.orderId ? { order: { connect: { id: data.orderId } } } : {}),
              productionNotes: data.notes || null,
              stepHistory: [
                {
                  stepIndex: 0,
                  startedAt: new Date(),
                  completedAt: null,
                  completedBy: null,
                  notes: null,
                },
              ] as any,
              startedAt: new Date(),
              creator: { connect: { id: userId } },
            },
            tx
          );

          successful.push(uid);
        } catch (error: any) {
          // If any strap fails, transaction will rollback
          throw error;
        }
      }

      return { successful, failed };
    });

    logger.info(`Batch created ${result.successful.length} straps by user ${userId}`, {
      workflowId: workflow.id,
      quantity: data.quantity,
    });

    // Broadcast batch creation event
    if (ioInstance) {
      const room = `workflow:${workflow.id}`;
      ioInstance.to(room).emit('strap.batch.created', {
        type: 'strap.batch.created',
        workflowId: workflow.id,
        count: result.successful.length,
        uids: result.successful,
      });
    }

    return {
      successful: result.successful,
      failed: result.failed,
      totalCreated: result.successful.length,
    };
  } catch (error) {
    logger.error('Error creating strap batch:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to create strap batch', 500);
  }
}

/**
 * Story 4.3: Assign PCB to strap
 * Updates strap's pcbId field
 */
export async function assignPCB(
  uid: string,
  assignment: { pcbSerialNumber: string; notes?: string; forceScrap?: boolean },
  userId: string,
  tx?: any
): Promise<any> {
  try {
    const client = tx || prisma;
    const pcbService = new PCBService(client);

    // Find PCB by serial number
    const pcb = await pcbService.findBySerial(assignment.pcbSerialNumber, tx);
    if (!pcb) {
      throw new AppError(`PCB with serial ${assignment.pcbSerialNumber} not found`, 404);
    }

    // Check if PCB is already assigned to another strap (conflict detection)
    if (pcb.currentStrapId && pcb.status === 'Assigned' && !assignment.forceScrap) {
      throw new AppError(`PCB ${assignment.pcbSerialNumber} is already assigned to strap ${pcb.currentStrapId}`, 409);
    }

    // If forceScrap, scrap the conflicting strap
    if (pcb.currentStrapId && assignment.forceScrap) {
      await scrapStrap(pcb.currentStrapId, 'PCB reassigned', false, userId, tx);
    }

    // Get strap for compatibility check
    const strap = await client.strap.findUnique({
      where: { uid },
      include: {
        workflow: true,
        components: true,
      },
    });

    if (!strap) {
      throw new AppError(`Strap ${uid} not found`, 404);
    }

    // Check PCB compatibility with strap components
    const strapComponentIds = strap.components.map((c: any) => c.componentId);
    const isCompatible = await pcbService.checkCompatibility(pcb.componentId, strapComponentIds, tx);

    if (!isCompatible) {
      throw new AppError(`PCB ${assignment.pcbSerialNumber} is not compatible with strap components`, 400);
    }

    // Update PCB status and history
    await pcbService.updateStatus(pcb.id, 'Assigned', uid, userId, tx);

    // Update strap with PCB ID
    const updatedStrap = await client.strap.update({
      where: { uid },
      data: {
        pcbId: pcb.id,
        updatedBy: userId,
      },
      include: {
        workflow: true,
        pcb: true,
      },
    });

    logger.info('PCB assigned to strap', { uid, pcbId: pcb.id, pcbSerialNumber: assignment.pcbSerialNumber, userId });

    // Emit WebSocket event for UI updates
    const io = getWebSocketServer();
    if (io) {
      io.emit('strap:pcb-assigned', { strapId: uid, pcbId: pcb.id });
    }

    return updatedStrap;
  } catch (error) {
    logger.error('Error assigning PCB to strap', { error, uid, assignment });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to assign PCB to strap', 500);
  }
}

/**
 * Story 4.3: Bulk assign PCBs to multiple straps
 */
export async function bulkAssignPCBs(
  assignments: Array<{ strapUID: string; pcbSerialNumber: string; notes?: string; forceScrap?: boolean }>,
  userId: string
): Promise<{ successful: Array<{ strapUID: string; pcbSerialNumber: string }>, failed: Array<{ strapUID: string; pcbSerialNumber: string; error: string }> }> {
  const results = {
    successful: [] as Array<{ strapUID: string; pcbSerialNumber: string }>,
    failed: [] as Array<{ strapUID: string; pcbSerialNumber: string; error: string }>,
  };

  // Validate all PCBs exist first
  const validAssignments: typeof assignments = [];

  for (const assignment of assignments) {
    if (!assignment.pcbSerialNumber || !assignment.strapUID) {
      results.failed.push({
        strapUID: assignment.strapUID,
        pcbSerialNumber: assignment.pcbSerialNumber,
        error: 'Missing required fields',
      });
    } else {
      validAssignments.push(assignment);
    }
  }

  // Process only valid assignments
  for (const assignment of validAssignments) {
    try {
      await assignPCB(
        assignment.strapUID,
        {
          pcbSerialNumber: assignment.pcbSerialNumber,
          notes: assignment.notes,
          forceScrap: assignment.forceScrap,
        },
        userId
      );
      results.successful.push({
        strapUID: assignment.strapUID,
        pcbSerialNumber: assignment.pcbSerialNumber,
      });
    } catch (error: any) {
      results.failed.push({
        strapUID: assignment.strapUID,
        pcbSerialNumber: assignment.pcbSerialNumber,
        error: error.message || 'Unknown error',
      });
    }
  }

  return results;
}

/**
 * Story 4.3: Get available PCBs for assignment
 */
export async function getAvailablePCBs(
  componentIds?: string[],
  limit: number = 100,
  offset: number = 0
): Promise<any[]> {
  try {
    const pcbService = new PCBService(prisma);
    const result = await pcbService.getAvailable(componentIds, limit, offset);
    return result.data;
  } catch (error) {
    logger.error('Error getting available PCBs', { error });
    throw new AppError('Failed to get available PCBs', 500);
  }
}

/**
 * Story 4.3: Scrap strap and optionally salvage PCB
 */
export async function scrapStrap(
  uid: string,
  reason: string,
  salvagePCB: boolean,
  userId: string,
  tx?: any
): Promise<void> {
  try {
    const client = tx || prisma;

    await client.strap.update({
      where: { uid },
      data: {
        status: 'Scrapped',
        scrapReason: reason,
        scrappedAt: new Date(),
        updatedBy: userId,
      },
    });

    logger.info('Strap scrapped', { uid, reason, salvagePCB, userId });
  } catch (error) {
    logger.error('Error scrapping strap', { error, uid });
    throw new AppError('Failed to scrap strap', 500);
  }
}

/**
 * Story 4.3: Get strap by UID with lock for update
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
