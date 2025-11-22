/**
 * Strap Creation Service
 * Handles strap creation, batch creation, and UID generation
 * Story 4.2: Strap Creation and Initialization
 */

import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import {
  Strap,
  StrapCreate,
  StrapCreateBatch,
  BatchResult,
  Workflow,
  StrapComponent,
  StrapPriority,
} from '@strap-tracker/shared/types';
import { Prisma } from '@prisma/client';
import { StrapRepository } from '../repositories/strap.repository';
import { formatStrapResponse } from './helpers/strap-formatting.helper';
import { broadcastStrapCreated, broadcastStrapBatchCreated } from './helpers/strap-websocket.helper';
import { checkInventoryAvailabilityWithTx, formatMissingComponents, allocateComponents } from './helpers/strap-inventory.helper';
import { getWebSocketServer } from './strap.service';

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
 * Pre-allocate components from all workflow steps
 * Story 4.2 - AC #3
 * Aggregates unique components across all steps for tracking
 */
export function preAllocateComponents(workflow: Workflow): StrapComponent[] {
  // Handle steps being stored as JSON with nested steps array
  const stepsData = workflow.steps as any;
  const steps = Array.isArray(stepsData) ? stepsData : (stepsData?.steps || []);

  if (steps.length === 0) {
    return [];
  }

  const componentMap = new Map<string, StrapComponent>();

  // Aggregate components from all steps
  for (const step of steps) {
    for (const req of step.requiredComponents || []) {
      const component = req as any;
      // Skip PCB components (they are assigned later)
      if (component.componentId && !component.componentId.toLowerCase().includes('pcb')) {
        if (componentMap.has(component.componentId)) {
          // If component already exists, sum the quantities
          const existing = componentMap.get(component.componentId)!;
          existing.quantity = (typeof existing.quantity === 'number' ? existing.quantity : 0) +
                              (typeof component.quantity === 'number' ? component.quantity : 0);
        } else {
          // Add new component
          componentMap.set(component.componentId, {
            componentId: component.componentId,
            quantity: component.quantity,
            consumedAt: null,
          });
        }
      }
    }
  }

  return Array.from(componentMap.values());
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
        const componentNames = await formatMissingComponents(inventoryCheck.missing || [], tx);
        throw new AppError(`Insufficient inventory: ${componentNames}`, 400);
      }

      // Allocate components (Story 4.5.3 ISSUE 3: increment allocatedQuantity)
      await allocateComponents(
        components.map((c) => ({ componentId: c.componentId, quantity: c.quantity })),
        tx
      );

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
          size: data.size || null, // Story 4.5.3: Optional size field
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
    const ioInstance = getWebSocketServer();
    if (ioInstance) {
      broadcastStrapCreated(ioInstance, workflow.id, strap);
    }

    // Return formatted strap
    return formatStrapResponse(strap);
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
        const componentNames = await formatMissingComponents(inventoryCheck.missing || [], tx);
        throw new AppError(`Insufficient inventory for batch: ${componentNames}`, 400);
      }

      // Allocate all components for batch (Story 4.5.3 ISSUE 3)
      await allocateComponents(totalComponents, tx);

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
              size: data.size || null, // Story 4.5.3: Optional size field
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
    const ioInstance = getWebSocketServer();
    if (ioInstance) {
      broadcastStrapBatchCreated(ioInstance, workflow.id, result.successful.length, result.successful);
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
