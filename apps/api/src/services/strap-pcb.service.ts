/**
 * Strap PCB Service
 * Handles PCB assignment operations for straps
 * Story 4.3: PCB Assignment
 */

import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { PCBStatus } from '@prisma/client';
import { PCBService } from './pcb.service';
import { broadcastPCBAssigned } from './helpers/strap-websocket.helper';
import { getBroadcaster } from './strap.service';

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
      // Import dynamically to avoid circular dependency
      const { scrapStrap } = await import('./strap-scrap.service');
      await scrapStrap(pcb.currentStrapId, 'PCB reassigned', false, userId, null, undefined, tx);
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
    const updatedPcb = await pcbService.updateStatus(pcb.id, PCBStatus.Assigned, uid, userId, tx);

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
    const broadcaster = getBroadcaster();
    if (broadcaster) {
      broadcastPCBAssigned(broadcaster, uid, pcb.id);
    }

    return { strap: updatedStrap, pcb: updatedPcb };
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
