/**
 * Strap WebSocket Helper
 * Handles WebSocket event broadcasting for strap operations
 *
 * Story 6.5.1: Uses WebSocketBroadcaster abstraction for provider flexibility
 */

import { getBroadcaster } from '../../websocket/broadcaster-factory';
import { StrapMovedEvent, Workflow } from '@strap-tracker/shared/types';
import { logger } from '../../utils/logger';

/**
 * Helper to get broadcaster and broadcast to room
 * Returns early if broadcaster is not available
 */
async function broadcastToRoom(room: string, event: string, data: unknown): Promise<void> {
  const broadcaster = getBroadcaster();
  if (!broadcaster) {
    logger.debug('No broadcaster available, skipping broadcast', { event, room });
    return;
  }
  await broadcaster.broadcastToRoom(room, event, data);
}

/**
 * Broadcast strap moved event
 */
export async function broadcastStrapMoved(
  workflowId: string,
  strapUid: string,
  fromStep: number,
  toStep: number,
  movedBy: string
): Promise<void> {
  const event: StrapMovedEvent = {
    type: 'strap.moved',
    strapUid,
    fromStep,
    toStep,
    movedBy,
    timestamp: new Date(),
  };

  const room = `workflow:${workflowId}`;
  await broadcastToRoom(room, 'strap.moved', event);

  logger.debug('Broadcast strap.moved event', {
    workflowId,
    room,
    strapUid,
    fromStep,
    toStep,
  });
}

/**
 * Broadcast strap created event
 */
export async function broadcastStrapCreated(
  workflowId: string,
  strap: any
): Promise<void> {
  const room = `workflow:${workflowId}`;
  const data = {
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
  };

  await broadcastToRoom(room, 'strap.created', data);

  logger.debug('Broadcast strap.created event', {
    workflowId,
    room,
    strapUid: strap.uid,
  });
}

/**
 * Broadcast batch strap creation event
 */
export async function broadcastStrapBatchCreated(
  workflowId: string,
  count: number,
  uids: string[]
): Promise<void> {
  const room = `workflow:${workflowId}`;
  await broadcastToRoom(room, 'strap.batch.created', {
    type: 'strap.batch.created',
    workflowId,
    count,
    uids,
  });
}

/**
 * Broadcast PCB assigned event
 * Note: Uses global broadcast (empty room) for backwards compatibility
 */
export async function broadcastPCBAssigned(
  strapUid: string,
  pcbId: string
): Promise<void> {
  // PCB assigned is broadcast globally to all connected clients
  // Using a special "global" room pattern
  const broadcaster = getBroadcaster();
  if (!broadcaster) {
    logger.debug('No broadcaster available, skipping PCB assigned broadcast');
    return;
  }
  // Broadcast to a global room (all clients should join this)
  await broadcaster.broadcastToRoom('global', 'strap:pcb-assigned', { strapId: strapUid, pcbId });
}

/**
 * Broadcast strap scrapped event
 */
export async function broadcastStrapScrapped(
  workflowId: string,
  uid: string,
  scrapReason: string,
  scrappedAt: Date,
  salvagePCB: boolean,
  salvageComponents: string[],
  salvageResults: string[],
  performedBy: string
): Promise<void> {
  const room = `workflow:${workflowId}`;
  await broadcastToRoom(room, 'strap.scrapped', {
    type: 'strap.scrapped',
    data: {
      uid,
      scrapReason,
      scrappedAt,
      salvagePCB,
      salvageComponents,
      salvageResults,
      performedBy,
    },
  });
}

/**
 * Broadcast bulk scrap event
 */
export async function broadcastBulkScrap(
  workflowId: string,
  successful: Array<{ uid: string; scrapReason: string; salvagePCB: boolean }>,
  totalCount: number,
  successCount: number,
  failureCount: number,
  performedBy: string
): Promise<void> {
  const room = `workflow:${workflowId}`;
  await broadcastToRoom(room, 'strap.bulk-scrapped', {
    type: 'strap.bulk-scrapped',
    data: {
      results: successful.map(s => ({
        uid: s.uid,
        success: true,
        scrapReason: s.scrapReason,
        salvagePCB: s.salvagePCB,
      })),
      totalCount,
      successCount,
      failureCount,
      performedBy,
    },
  });
}

/**
 * Broadcast strap unscrapped event
 */
export async function broadcastStrapUnscrapped(
  workflowId: string,
  uid: string,
  restoredStatus: string,
  restoredStepIndex: number,
  performedBy: string
): Promise<void> {
  const room = `workflow:${workflowId}`;
  await broadcastToRoom(room, 'strap.unscrapped', {
    type: 'strap.unscrapped',
    data: {
      uid,
      restoredStatus,
      restoredStepIndex,
      performedBy,
    },
  });
}

/**
 * Broadcast strap completed event
 */
export async function broadcastStrapCompleted(
  workflowId: string,
  strapUid: string,
  completedBy: string,
  completionMetrics: any
): Promise<void> {
  // Use consistent workflow:id room naming (colon separator)
  const room = `workflow:${workflowId}`;
  await broadcastToRoom(room, 'strap.completed', {
    type: 'strap.completed',
    strapUid,
    workflowId,
    completedBy,
    completionMetrics,
    isAvailableForOrders: true,
    timestamp: new Date(),
  });
}

/**
 * Broadcast strap quarantined event
 */
export async function broadcastStrapQuarantined(
  workflowId: string,
  strapUid: string,
  reason: string,
  issueDescription: string,
  quarantinedBy: string
): Promise<void> {
  // Use consistent workflow:id room naming (colon separator)
  const room = `workflow:${workflowId}`;
  await broadcastToRoom(room, 'strap.quarantined', {
    type: 'strap.quarantined',
    strapUid,
    workflowId,
    reason,
    issueDescription,
    quarantinedBy,
    timestamp: new Date(),
  });
}
