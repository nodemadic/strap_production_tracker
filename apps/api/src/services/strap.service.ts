/**
 * Strap Service
 * Story 4.1: Kanban Board Interface - Tasks 2, 3, 4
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
} from '@strap-tracker/shared/types';
import type { Server as SocketIOServer } from 'socket.io';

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
