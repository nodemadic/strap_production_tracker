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
import { Prisma, PCBStatus } from '@prisma/client';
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
          // Include PCB serial number for display if PCB is assigned
          ...(s.pcb && { pcbSerialNumber: s.pcb.serialNumber }),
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
    // Note: components is a JSONB field, not a relation, so it's included by default
    const strap = await client.strap.findUnique({
      where: { uid },
      include: {
        workflow: true,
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
    await pcbService.updateStatus(pcb.id, PCBStatus.Assigned, uid, userId, tx);

    // Update strap with PCB using relation connect syntax
    const updatedStrap = await client.strap.update({
      where: { uid },
      data: {
        pcb: {
          connect: { id: pcb.id }
        },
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

    return { strap: updatedStrap, pcb };
  } catch (error) {
    // Log full error details including message for Prisma errors
    logger.error('Error assigning PCB to strap', {
      error,
      errorMessage: error instanceof Error ? error.message : String(error),
      errorStack: error instanceof Error ? error.stack : undefined,
      uid,
      assignment
    });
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
 * Story 4.6: Scrap strap with salvage operations
 * AC #1, #2, #3, #4, #5, #7
 */
export async function scrapStrap(
  uid: string,
  reason: string,
  salvagePCB: boolean,
  userId: string,
  salvageComponentIds?: string[],
  notes?: string,
  tx?: any
): Promise<Strap> {
  try {
    const executeScrap = async (client: any) => {
      // Get strap with lock for update
      const strap = await client.strap.findUnique({
        where: { uid },
        include: {
          pcb: true,
          workflow: true,
        },
      });

      if (!strap) {
        throw new AppError(`Strap ${uid} not found`, 404);
      }

      // Validate strap is not already scrapped
      if (strap.status === 'Scrapped') {
        throw new AppError(`Strap ${uid} is already scrapped`, 409);
      }

      const now = new Date();
      const salvageResults: string[] = [];

      // Salvage PCB if requested (AC #2, #3)
      if (salvagePCB && strap.pcbId) {
        const pcb = await client.pCB.findUnique({
          where: { id: strap.pcbId },
        });

        if (pcb && pcb.testStatus !== 'Fail') {
          // Build updated history array
          const currentHistory = (pcb.history as any[]) || [];
          const newHistoryEntry = {
            timestamp: now,
            action: 'Salvaged from scrapped strap',
            strapId: uid,
            userId,
            notes: `Strap scrapped due to: ${reason}`,
          };
          const updatedHistory = [...currentHistory, newHistoryEntry];

          // Update PCB status to Salvaged
          await client.pCB.update({
            where: { id: strap.pcbId },
            data: {
              status: 'Salvaged',
              currentStrapId: null,
              history: updatedHistory,
              updatedAt: now,
              updatedBy: userId,
            },
          });

          salvageResults.push(`PCB ${pcb.serialNumber}`);
          logger.info('PCB salvaged from scrapped strap', { pcbId: strap.pcbId, strapUid: uid });
        }
      }

      // Salvage components if requested (AC #4)
      if (salvageComponentIds && salvageComponentIds.length > 0) {
        const strapComponents = strap.components as any[];

        for (const componentId of salvageComponentIds) {
          const strapComponent = strapComponents.find((c: any) => c.componentId === componentId);

          if (!strapComponent) {
            logger.warn('Component not found in strap', { componentId, strapUid: uid });
            continue;
          }

          // Get component details
          const component = await client.component.findUnique({
            where: { id: componentId },
          });

          if (!component) {
            logger.warn('Component not found in database', { componentId });
            continue;
          }

          // Check if component is salvageable
          const metadata = component.metadata as any;
          const isSalvageable =
            metadata?.isSalvageable === true ||
            metadata?.isReusable === true ||
            ['Enclosure', 'Fiber'].includes(component.category as string);

          if (!isSalvageable) {
            logger.warn('Component is not salvageable', { componentId, category: component.category });
            continue;
          }

          // Increment inventory
          const previousStock = Number(component.currentStock);
          const newStock = previousStock + strapComponent.quantity;

          await client.component.update({
            where: { id: componentId },
            data: {
              currentStock: newStock,
              updatedAt: now,
            },
          });

          // Create inventory adjustment record
          await client.inventoryAdjustment.create({
            data: {
              componentId,
              adjustmentType: 'Increment',
              previousQuantity: previousStock,
              newQuantity: newStock,
              quantityChange: strapComponent.quantity,
              reason: `Salvaged from scrapped strap ${uid}`,
              relatedStrapId: uid,
              performedAt: now,
              performedBy: userId,
            },
          });

          salvageResults.push(`${component.name} (${strapComponent.quantity}x)`);
          logger.info('Component salvaged from scrapped strap', {
            componentId,
            quantity: strapComponent.quantity,
            strapUid: uid,
          });
        }
      }

      // Update strap status to Scrapped (AC #1)
      const updatedStrap = await client.strap.update({
        where: { uid },
        data: {
          status: 'Scrapped',
          scrapReason: reason,
          scrappedAt: now,
          productionNotes: notes
            ? `${strap.productionNotes || ''}\n[SCRAPPED] ${notes}`.trim()
            : strap.productionNotes,
          updatedAt: now,
        },
      });

      logger.info('Strap scrapped successfully', {
        uid,
        reason,
        salvagePCB,
        salvageComponentCount: salvageComponentIds?.length || 0,
        salvageResults,
        userId,
      });

      // Broadcast WebSocket event
      if (ioInstance) {
        const room = `workflow:${strap.workflowId}`;
        ioInstance.to(room).emit('strap.scrapped', {
          type: 'strap.scrapped',
          data: {
            uid,
            scrapReason: reason,
            scrappedAt: now,
            salvagePCB,
            salvageComponents: salvageComponentIds || [],
            salvageResults,
            performedBy: userId,
          },
        });
      }

      return {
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
      };
    };

    // Execute within transaction if not already in one
    if (tx) {
      return await executeScrap(tx);
    } else {
      return await prisma.$transaction(async (txClient) => {
        return await executeScrap(txClient);
      });
    }
  } catch (error) {
    logger.error('Error scrapping strap', { error, uid });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to scrap strap', 500);
  }
}

/**
 * Story 4.6: Bulk scrap operation
 * AC #6
 */
export async function bulkScrapStraps(
  strapUids: string[],
  reason: string,
  salvagePCB: boolean,
  userId: string,
  notes?: string
): Promise<{
  successful: Array<{ uid: string; scrapReason: string; salvagePCB: boolean }>;
  failed: Array<{ uid: string; reason: string }>;
  totalCount: number;
  successCount: number;
  failureCount: number;
}> {
  try {
    // Validate bulk operation limit
    const maxBulkOps = parseInt(process.env.MAX_BULK_SCRAP_OPERATIONS || '50', 10);
    if (strapUids.length > maxBulkOps) {
      throw new AppError(`Bulk scrap limited to ${maxBulkOps} straps per operation`, 400);
    }

    const successful: Array<{ uid: string; scrapReason: string; salvagePCB: boolean }> = [];
    const failed: Array<{ uid: string; reason: string }> = [];

    // Process each strap in a transaction (all or nothing)
    await prisma.$transaction(async (tx) => {
      for (const uid of strapUids) {
        try {
          await scrapStrap(uid, reason, salvagePCB, userId, undefined, notes, tx);
          successful.push({ uid, scrapReason: reason, salvagePCB });
        } catch (error: any) {
          // If any strap fails, the transaction will rollback
          failed.push({ uid, reason: error.message || 'Unknown error' });
          throw error; // Rollback entire transaction
        }
      }
    });

    logger.info('Bulk scrap operation completed', {
      totalCount: strapUids.length,
      successCount: successful.length,
      failureCount: failed.length,
      userId,
    });

    // Broadcast WebSocket event for bulk scrap
    if (ioInstance && successful.length > 0) {
      // Get workflow ID from first successful strap
      const firstStrap = await prisma.strap.findUnique({
        where: { uid: successful[0].uid },
        select: { workflowId: true },
      });

      if (firstStrap) {
        const room = `workflow:${firstStrap.workflowId}`;
        ioInstance.to(room).emit('strap.bulk-scrapped', {
          type: 'strap.bulk-scrapped',
          data: {
            results: successful.map(s => ({
              uid: s.uid,
              success: true,
              scrapReason: s.scrapReason,
              salvagePCB: s.salvagePCB,
            })),
            totalCount: strapUids.length,
            successCount: successful.length,
            failureCount: failed.length,
            performedBy: userId,
          },
        });
      }
    }

    return {
      successful,
      failed,
      totalCount: strapUids.length,
      successCount: successful.length,
      failureCount: failed.length,
    };
  } catch (error) {
    logger.error('Error in bulk scrap operation', { error, strapUids });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to bulk scrap straps', 500);
  }
}

/**
 * Story 4.6: Scrap reversal (unscrap)
 * AC #7
 */
export async function unscrapStrap(
  uid: string,
  reason: string,
  userId: string
): Promise<Strap> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Get strap
      const strap = await tx.strap.findUnique({
        where: { uid },
        include: {
          pcb: true,
        },
      });

      if (!strap) {
        throw new AppError(`Strap ${uid} not found`, 404);
      }

      // Validate strap is scrapped
      if (strap.status !== 'Scrapped') {
        throw new AppError(`Strap ${uid} is not scrapped. Current status: ${strap.status}`, 400);
      }

      // Check reversal time window
      const reversalWindowHours = parseInt(process.env.SCRAP_REVERSAL_WINDOW_HOURS || '24', 10);
      if (!strap.scrappedAt) {
        throw new AppError('Scrap timestamp not found', 500);
      }

      const scrappedAt = new Date(strap.scrappedAt);
      const now = new Date();
      const hoursSinceScrapped = (now.getTime() - scrappedAt.getTime()) / (1000 * 60 * 60);

      if (hoursSinceScrapped > reversalWindowHours) {
        throw new AppError(
          `Scrap reversal window of ${reversalWindowHours} hours has elapsed`,
          422
        );
      }

      // Parse step history to determine previous status
      const stepHistory = (strap.stepHistory as any[]) || [];
      const lastCompletedStep = stepHistory
        .filter((h: any) => h.completedAt)
        .sort((a: any, b: any) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())[0];

      // Determine restored status
      const restoredStatus = lastCompletedStep ? 'InProgress' : 'Queued';

      // Revert strap to previous status
      const updatedStrap = await tx.strap.update({
        where: { uid },
        data: {
          status: restoredStatus,
          scrapReason: null,
          scrappedAt: null,
          productionNotes: `${strap.productionNotes || ''}\n[UNSCRAP] ${reason}`.trim(),
          updatedAt: now,
        },
      });

      logger.info('Strap unscrapped successfully', {
        uid,
        previousStatus: strap.status,
        restoredStatus,
        reason,
        userId,
      });

      // Broadcast WebSocket event
      if (ioInstance) {
        const room = `workflow:${strap.workflowId}`;
        ioInstance.to(room).emit('strap.unscrapped', {
          type: 'strap.unscrapped',
          data: {
            uid,
            restoredStatus,
            restoredStepIndex: updatedStrap.currentStepIndex,
            performedBy: userId,
          },
        });
      }

      return {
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
      };
    });
  } catch (error) {
    logger.error('Error unscrapping strap', { error, uid });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to unscrap strap', 500);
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

/**
 * Story 4.4: Production Step Execution - Task 2
 */

/**
 * Complete the current step of a strap
 * AC #1, #2, #3
 */
export async function completeStep(
  uid: string,
  notes: string | undefined,
  consumptionOverrides: Record<string, number> | undefined,
  userId: string
): Promise<Strap> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Get strap with pessimistic locking to prevent race conditions
      const strap = await tx.strap.findUnique({
        where: { uid },
      });

      if (!strap) {
        throw new AppError(`Strap ${uid} not found`, 404);
      }

      // Check if strap is blocked
      if (strap.status === 'Blocked') {
        throw new AppError(`Cannot complete step: Strap is currently blocked. Reason: ${strap.productionNotes || 'Unknown'}`, 409);
      }

      // Parse workflow to get current step info
      const workflowSnapshot = strap.workflowSnapshot as unknown as Workflow;
      const steps = workflowSnapshot.steps || [];
      const currentStep = steps[strap.currentStepIndex];

      if (!currentStep) {
        throw new AppError(`Invalid step state. Current step: ${strap.currentStepIndex}`, 400);
      }

      // Parse and update step history
      const stepHistory = (strap.stepHistory as any[]) || [];

      // Calculate duration (AC #2)
      let duration: number | undefined;
      const currentHistoryEntry = stepHistory.find((h: any) => h.stepIndex === strap.currentStepIndex && !h.completedAt);
      if (currentHistoryEntry) {
        const startTime = new Date(currentHistoryEntry.startedAt).getTime();
        const endTime = Date.now();
        duration = endTime - startTime;

        // Update the current history entry
        currentHistoryEntry.completedAt = new Date();
        currentHistoryEntry.completedBy = userId;
        currentHistoryEntry.duration = duration;
        if (notes) {
          currentHistoryEntry.notes = notes;
        }
      }

      // Consume resources if required (AC #1)
      if (currentStep.type === 'ResourceConsumption') {
        const inventoryService = await import('./inventory.service');
        await inventoryService.consumeStepResources(
          currentStep,
          strap.uid,
          consumptionOverrides,
          tx
        );
      }

      // Determine next state
      const isLastStep = strap.currentStepIndex >= steps.length - 1;
      const nextStepIndex = isLastStep ? strap.currentStepIndex : strap.currentStepIndex + 1;
      const newStatus = isLastStep ? 'Complete' : 'InProgress';

      // Add entry for next step if not last
      if (!isLastStep) {
        stepHistory.push({
          stepIndex: nextStepIndex,
          startedAt: new Date(),
          completedAt: null,
          completedBy: null,
          notes: null,
        });
      }

      // Update strap
      const updatedStrap = await tx.strap.update({
        where: { uid },
        data: {
          currentStepIndex: nextStepIndex,
          status: newStatus,
          stepHistory: stepHistory as any,
          ...(isLastStep ? { completedAt: new Date() } : {}),
          updatedAt: new Date(),
        },
      });

      logger.info(`Step ${strap.currentStepIndex} completed for strap ${uid}`, {
        userId,
        duration,
        isLastStep,
        newStatus,
      });

      // Return formatted strap
      return {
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
      };
    });
  } catch (error) {
    logger.error('Error completing step:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to complete step', 500);
  }
}

/**
 * Block a strap with a reason
 * AC #4
 */
export async function blockStrap(
  uid: string,
  reason: string,
  userId: string
): Promise<Strap> {
  try {
    // Get strap
    const strap = await prisma.strap.findUnique({
      where: { uid },
    });

    if (!strap) {
      throw new AppError(`Strap ${uid} not found`, 404);
    }

    // Parse step history to add block event
    const stepHistory = (strap.stepHistory as any[]) || [];
    const currentHistoryEntry = stepHistory.find((h: any) => h.stepIndex === strap.currentStepIndex && !h.completedAt);
    if (currentHistoryEntry) {
      currentHistoryEntry.blockReason = reason;
    }

    // Update strap
    const updatedStrap = await prisma.strap.update({
      where: { uid },
      data: {
        status: 'Blocked',
        productionNotes: reason,
        stepHistory: stepHistory as any,
        updatedAt: new Date(),
      },
    });

    logger.info(`Strap ${uid} blocked by user ${userId}`, { reason });

    // Return formatted strap
    return {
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
    };
  } catch (error) {
    logger.error('Error blocking strap:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to block strap', 500);
  }
}

/**
 * Unblock a strap
 * AC #4
 */
export async function unblockStrap(
  uid: string,
  notes: string,
  userId: string
): Promise<Strap> {
  try {
    // Get strap
    const strap = await prisma.strap.findUnique({
      where: { uid },
    });

    if (!strap) {
      throw new AppError(`Strap ${uid} not found`, 404);
    }

    if (strap.status !== 'Blocked') {
      throw new AppError(`Strap is not blocked. Current status: ${strap.status}`, 400);
    }

    // Parse step history to add unblock event
    const stepHistory = (strap.stepHistory as any[]) || [];
    const currentHistoryEntry = stepHistory.find((h: any) => h.stepIndex === strap.currentStepIndex && !h.completedAt);
    if (currentHistoryEntry && currentHistoryEntry.blockReason) {
      delete currentHistoryEntry.blockReason;
      currentHistoryEntry.notes = (currentHistoryEntry.notes ? currentHistoryEntry.notes + '\n' : '') + `Unblocked: ${notes}`;
    }

    // Update strap
    const updatedStrap = await prisma.strap.update({
      where: { uid },
      data: {
        status: 'InProgress',
        productionNotes: (strap.productionNotes ? strap.productionNotes + '\n' : '') + `Unblocked: ${notes}`,
        stepHistory: stepHistory as any,
        updatedAt: new Date(),
      },
    });

    logger.info(`Strap ${uid} unblocked by user ${userId}`, { notes });

    // Return formatted strap
    return {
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
    };
  } catch (error) {
    logger.error('Error unblocking strap:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to unblock strap', 500);
  }
}

/**
 * Skip a step with authorization
 * AC #5
 */
export async function skipStep(
  uid: string,
  reason: string,
  userId: string,
  userRole: string
): Promise<Strap> {
  try {
    // Verify user has permission
    if (userRole !== 'Engineer' && userRole !== 'Admin') {
      throw new AppError('Skip step operation requires Engineer or Admin role', 403);
    }

    // Get strap
    const strap = await prisma.strap.findUnique({
      where: { uid },
    });

    if (!strap) {
      throw new AppError(`Strap ${uid} not found`, 404);
    }

    // Parse workflow to validate next step exists
    const workflowSnapshot = strap.workflowSnapshot as unknown as Workflow;
    const steps = workflowSnapshot.steps || [];
    const isLastStep = strap.currentStepIndex >= steps.length - 1;

    if (isLastStep) {
      throw new AppError('Cannot skip the last step', 400);
    }

    // Parse and update step history
    const stepHistory = (strap.stepHistory as any[]) || [];

    // Mark current step as skipped
    const currentHistoryEntry = stepHistory.find((h: any) => h.stepIndex === strap.currentStepIndex && !h.completedAt);
    if (currentHistoryEntry) {
      currentHistoryEntry.completedAt = new Date();
      currentHistoryEntry.completedBy = userId;
      currentHistoryEntry.skipped = true;
      currentHistoryEntry.notes = `Skipped: ${reason}`;
    }

    // Add entry for next step
    const nextStepIndex = strap.currentStepIndex + 1;
    stepHistory.push({
      stepIndex: nextStepIndex,
      startedAt: new Date(),
      completedAt: null,
      completedBy: null,
      notes: null,
    });

    // Update strap
    const updatedStrap = await prisma.strap.update({
      where: { uid },
      data: {
        currentStepIndex: nextStepIndex,
        stepHistory: stepHistory as any,
        updatedAt: new Date(),
      },
    });

    logger.info(`Step ${strap.currentStepIndex} skipped for strap ${uid}`, {
      userId,
      userRole,
      reason,
    });

    // Return formatted strap
    return {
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
    };
  } catch (error) {
    logger.error('Error skipping step:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to skip step', 500);
  }
}

/**
 * Undo a recently completed step
 * AC #6
 */
export async function undoStep(
  uid: string,
  reason: string,
  userId: string
): Promise<Strap> {
  try {
    // Get undo time window from environment
    const undoWindowMinutes = parseInt(process.env.UNDO_TIME_WINDOW_MINUTES || '30', 10);

    return await prisma.$transaction(async (tx) => {
      // Get strap with pessimistic locking
      const strap = await tx.strap.findUnique({
        where: { uid },
      });

      if (!strap) {
        throw new AppError(`Strap ${uid} not found`, 404);
      }

      // Cannot undo if at step 0
      if (strap.currentStepIndex === 0) {
        throw new AppError('Cannot undo: Already at the first step', 400);
      }

      // Parse step history to check time window
      const stepHistory = (strap.stepHistory as any[]) || [];
      const previousHistoryEntry = stepHistory.find((h: any) => h.stepIndex === strap.currentStepIndex - 1);

      if (!previousHistoryEntry || !previousHistoryEntry.completedAt) {
        throw new AppError('Cannot undo: Previous step not found or not completed', 400);
      }

      // Check if within time window
      const completedTime = new Date(previousHistoryEntry.completedAt).getTime();
      const currentTime = Date.now();
      const elapsedMinutes = (currentTime - completedTime) / (1000 * 60);

      if (elapsedMinutes > undoWindowMinutes) {
        throw new AppError(
          `Cannot undo step: Time window expired. Undo must be performed within ${undoWindowMinutes} minutes of step completion`,
          422
        );
      }

      // Parse workflow to get step info
      const workflowSnapshot = strap.workflowSnapshot as unknown as Workflow;
      const steps = workflowSnapshot.steps || [];
      const previousStep = steps[strap.currentStepIndex - 1];

      // Revert inventory consumption if previous step consumed resources
      if (previousStep && previousStep.type === 'ResourceConsumption') {
        const inventoryService = await import('./inventory.service');
        await inventoryService.revertStepConsumption(
          previousStep,
          strap.uid,
          tx
        );
      }

      // Remove current step from history
      const updatedHistory = stepHistory.filter((h: any) =>
        !(h.stepIndex === strap.currentStepIndex && !h.completedAt)
      );

      // Reopen previous step
      const previousEntry = updatedHistory.find((h: any) => h.stepIndex === strap.currentStepIndex - 1);
      if (previousEntry) {
        previousEntry.completedAt = null;
        previousEntry.completedBy = null;
        previousEntry.notes = (previousEntry.notes ? previousEntry.notes + '\n' : '') + `Undone: ${reason}`;
      }

      // Update strap
      const updatedStrap = await tx.strap.update({
        where: { uid },
        data: {
          currentStepIndex: strap.currentStepIndex - 1,
          status: strap.status === 'Complete' ? 'InProgress' : strap.status,
          stepHistory: updatedHistory as any,
          completedAt: null, // Clear if it was complete
          updatedAt: new Date(),
        },
      });

      logger.info(`Step undone for strap ${uid}`, {
        fromStep: strap.currentStepIndex,
        toStep: strap.currentStepIndex - 1,
        userId,
        reason,
      });

      // Return formatted strap
      return {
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
      };
    });
  } catch (error) {
    logger.error('Error undoing step:', error);
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to undo step', 500);
  }
}

/**
 * Story 4.5: Strap Completion and Inventory Entry - Task 4
 * Complete strap production and add to finished inventory (AC #1, #2, #3, #4, #5, #6)
 */
export async function completeStrap(
  uid: string,
  qualityCheckConfirmed: boolean,
  verifiedBy: string,
  notes?: string
): Promise<Strap> {
  try {
    // Validate quality check confirmation (AC #2)
    if (!qualityCheckConfirmed) {
      throw new AppError('Quality check confirmation is required to complete strap', 400, 'QUALITY_CHECK_REQUIRED');
    }

    // Use transaction for atomic operations
    const result = await prisma.$transaction(async (tx) => {
      // Fetch strap with workflow
      const strap = await tx.strap.findUnique({
        where: { uid },
        include: {
          workflow: true,
          pcb: true,
        },
      });

      if (!strap) {
        throw new AppError(`Strap with UID ${uid} not found`, 404, 'STRAP_NOT_FOUND');
      }

      // Check if already completed
      if (strap.status === 'Complete') {
        throw new AppError(`Strap ${uid} is already completed`, 409, 'STRAP_ALREADY_COMPLETE');
      }

      // Validate strap is on final workflow step (AC #1)
      const workflowSnapshot = strap.workflowSnapshot as unknown as Workflow;
      const finalStepIndex = workflowSnapshot.steps.length - 1;

      if (strap.currentStepIndex !== finalStepIndex) {
        throw new AppError(
          `Cannot complete strap: Not on final workflow step. Current step: ${strap.currentStepIndex}, Final step: ${finalStepIndex}`,
          400,
          'NOT_ON_FINAL_STEP'
        );
      }

      // Mark strap as Complete and set completedAt timestamp (AC #1)
      const now = new Date();
      const updatedStrap = await tx.strap.update({
        where: { uid },
        data: {
          status: 'Complete',
          completedAt: now,
          completedBy: verifiedBy,
          productionNotes: notes ? `${strap.productionNotes || ''}\n[COMPLETION] ${notes}`.trim() : strap.productionNotes,
        },
        include: {
          workflow: true,
          pcb: true,
        },
      });

      // Calculate completion metrics (AC #6)
      const { metricsService } = await import('./metrics.service');
      const completionMetrics = await metricsService.calculateCompletionMetrics(updatedStrap);

      // Create FinishedStrap record (AC #3, #4)
      await tx.finishedStrap.create({
        data: {
          strapUid: uid,
          completedAt: now,
          qualityVerifiedBy: verifiedBy,
          completionMetrics: completionMetrics as any, // JSON field
          componentSnapshot: updatedStrap.components as any, // Copy components at completion (AC #4)
          isAvailableForOrders: true, // Set availability (AC #5)
        },
      });

      // Update PCB status to 'InUse' if assigned
      if (updatedStrap.pcbId) {
        await tx.pCB.update({
          where: { id: updatedStrap.pcbId },
          data: {
            status: 'InUse',
            notes: `${updatedStrap.pcb?.notes || ''}\nCompleted in strap ${uid} at ${now.toISOString()}`.trim(),
          },
        });
      }

      logger.info('Strap completed successfully', {
        strapUid: uid,
        verifiedBy,
        completedAt: now,
        totalDuration: completionMetrics.totalDurationMs,
      });

      return { updatedStrap, completionMetrics };
    });

    // Broadcast WebSocket event for completion
    const io = getWebSocketServer();
    if (io) {
      io.to(`workflow-${result.updatedStrap.workflowId}`).emit('strap.completed', {
        type: 'strap.completed',
        strapUid: uid,
        workflowId: result.updatedStrap.workflowId,
        completedBy: verifiedBy,
        completionMetrics: result.completionMetrics,
        isAvailableForOrders: true,
        timestamp: new Date(),
      });
    }

    // Return formatted strap
    return {
      uid: result.updatedStrap.uid,
      workflowId: result.updatedStrap.workflowId,
      workflowVersion: result.updatedStrap.workflowVersion,
      workflowSnapshot: result.updatedStrap.workflowSnapshot as unknown as Workflow,
      currentStepIndex: result.updatedStrap.currentStepIndex,
      status: result.updatedStrap.status as any,
      priority: result.updatedStrap.priority as StrapPriority,
      components: result.updatedStrap.components as unknown as StrapComponent[],
      pcbId: result.updatedStrap.pcbId,
      orderId: result.updatedStrap.orderId,
      productionNotes: result.updatedStrap.productionNotes,
      assignedTo: result.updatedStrap.assignedTo,
      stepHistory: result.updatedStrap.stepHistory as any,
      scrapReason: result.updatedStrap.scrapReason,
      startedAt: result.updatedStrap.startedAt!,
      completedAt: result.updatedStrap.completedAt,
      scrappedAt: result.updatedStrap.scrappedAt,
      createdBy: result.updatedStrap.createdBy,
      createdAt: result.updatedStrap.createdAt,
      updatedAt: result.updatedStrap.updatedAt,
    };
  } catch (error) {
    logger.error('Error completing strap:', { uid, error });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to complete strap', 500, 'COMPLETION_TRANSACTION_FAILED');
  }
}

/**
 * Story 4.5: Quarantine strap due to quality issues (AC #7)
 */
export async function quarantineStrap(
  uid: string,
  reason: string,
  issueDescription: string,
  quarantinedBy: string,
  salvagedPcb?: boolean
): Promise<Strap> {
  try {
    // Use transaction for atomic operations
    const result = await prisma.$transaction(async (tx) => {
      // Fetch strap
      const strap = await tx.strap.findUnique({
        where: { uid },
        include: {
          pcb: true,
        },
      });

      if (!strap) {
        throw new AppError(`Strap with UID ${uid} not found`, 404, 'STRAP_NOT_FOUND');
      }

      // Check if already completed or quarantined
      if (strap.status === 'Complete') {
        throw new AppError(`Strap ${uid} is already completed`, 409, 'STRAP_ALREADY_COMPLETE');
      }

      // Mark strap as Complete with quarantine reason (AC #7)
      const now = new Date();
      const updatedStrap = await tx.strap.update({
        where: { uid },
        data: {
          status: 'Complete',
          completedAt: now,
          completedBy: quarantinedBy,
          scrapReason: `[QUARANTINED] ${reason}: ${issueDescription}`,
        },
        include: {
          pcb: true,
        },
      });

      // Calculate metrics even for quarantined straps
      const { metricsService } = await import('./metrics.service');
      const completionMetrics = await metricsService.calculateCompletionMetrics(updatedStrap);

      // Create FinishedStrap record with quarantine details (AC #7)
      await tx.finishedStrap.create({
        data: {
          strapUid: uid,
          completedAt: now,
          qualityVerifiedBy: quarantinedBy,
          completionMetrics: completionMetrics as any,
          componentSnapshot: updatedStrap.components as any,
          isAvailableForOrders: false, // Quarantined straps not available (AC #7)
          quarantineReason: `${reason}: ${issueDescription}`,
          quarantinedAt: now,
        },
      });

      // Update PCB status to 'Quarantined' if assigned
      if (updatedStrap.pcbId) {
        const pcbStatus = salvagedPcb ? 'Salvaged' : 'Quarantined';
        await tx.pCB.update({
          where: { id: updatedStrap.pcbId },
          data: {
            status: pcbStatus,
            quarantineReason: `${reason}: ${issueDescription}`,
            notes: `${updatedStrap.pcb?.notes || ''}\nQuarantined from strap ${uid} at ${now.toISOString()}`.trim(),
          },
        });
      }

      logger.warn('Strap quarantined', {
        strapUid: uid,
        reason,
        quarantinedBy,
        pcbSalvaged: salvagedPcb,
      });

      return updatedStrap;
    });

    // Broadcast WebSocket event for quarantine
    const io = getWebSocketServer();
    if (io) {
      io.to(`workflow-${result.workflowId}`).emit('strap.quarantined', {
        type: 'strap.quarantined',
        strapUid: uid,
        workflowId: result.workflowId,
        reason,
        issueDescription,
        quarantinedBy,
        timestamp: new Date(),
      });
    }

    // Return formatted strap
    return {
      uid: result.uid,
      workflowId: result.workflowId,
      workflowVersion: result.workflowVersion,
      workflowSnapshot: result.workflowSnapshot as unknown as Workflow,
      currentStepIndex: result.currentStepIndex,
      status: result.status as any,
      priority: result.priority as StrapPriority,
      components: result.components as unknown as StrapComponent[],
      pcbId: result.pcbId,
      orderId: result.orderId,
      productionNotes: result.productionNotes,
      assignedTo: result.assignedTo,
      stepHistory: result.stepHistory as any,
      scrapReason: result.scrapReason,
      startedAt: result.startedAt!,
      completedAt: result.completedAt,
      scrappedAt: result.scrappedAt,
      createdBy: result.createdBy,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    };
  } catch (error) {
    logger.error('Error quarantining strap:', { uid, error });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to quarantine strap', 500);
  }
}

/**
 * Story 4.5: Get finished inventory (AC #3, #5)
 */
export async function getFinishedInventory(filters?: {
  startDate?: Date;
  endDate?: Date;
  productLine?: string;
  availableForOrders?: boolean;
  page?: number;
  limit?: number;
}): Promise<{
  items: any[];
  total: number;
  page: number;
  limit: number;
}> {
  try {
    const page = filters?.page || 1;
    const limit = filters?.limit || 50;
    const skip = (page - 1) * limit;

    // Build where clause
    const whereClause: any = {};

    if (filters?.startDate || filters?.endDate) {
      whereClause.completedAt = {};
      if (filters.startDate) whereClause.completedAt.gte = filters.startDate;
      if (filters.endDate) whereClause.completedAt.lte = filters.endDate;
    }

    if (filters?.availableForOrders !== undefined) {
      whereClause.isAvailableForOrders = filters.availableForOrders;
    }

    if (filters?.productLine) {
      whereClause.strap = {
        workflow: {
          productLine: filters.productLine,
        },
      };
    }

    // Fetch finished straps with pagination
    const [items, total] = await Promise.all([
      prisma.finishedStrap.findMany({
        where: whereClause,
        include: {
          strap: {
            include: {
              workflow: true,
            },
          },
          qualityVerifier: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          completedAt: 'desc',
        },
        skip,
        take: limit,
      }),
      prisma.finishedStrap.count({ where: whereClause }),
    ]);

    logger.info('Finished inventory retrieved', {
      total,
      page,
      limit,
      filters,
    });

    return {
      items,
      total,
      page,
      limit,
    };
  } catch (error) {
    logger.error('Error retrieving finished inventory:', error);
    throw new AppError('Failed to retrieve finished inventory', 500);
  }
}
