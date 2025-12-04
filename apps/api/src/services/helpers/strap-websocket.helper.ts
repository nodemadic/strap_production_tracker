/**
 * Strap WebSocket Helper
 * Handles WebSocket event broadcasting for strap operations
 */

import type { WebSocketBroadcaster } from '../../websocket/broadcaster.interface';
import { StrapMovedEvent, Workflow } from '@strap-tracker/shared/types';
import { logger } from '../../utils/logger';

/**
 * Broadcast strap moved event
 */
export function broadcastStrapMoved(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  strapUid: string,
  fromStep: number,
  toStep: number,
  movedBy: string
): void {
  const event: StrapMovedEvent = {
    type: 'strap.moved',
    strapUid,
    fromStep,
    toStep,
    movedBy,
    timestamp: new Date(),
  };

  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.moved', event);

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
export function broadcastStrapCreated(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  strap: any
): void {
  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.created', {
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
    workflowId,
    room,
    strapUid: strap.uid,
  });
}

/**
 * Broadcast batch strap creation event
 */
export function broadcastStrapBatchCreated(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  count: number,
  uids: string[]
): void {
  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.batch.created', {
    type: 'strap.batch.created',
    workflowId,
    count,
    uids,
  });
}

/**
 * Broadcast PCB assigned event
 */
export function broadcastPCBAssigned(
  broadcaster: WebSocketBroadcaster,
  strapUid: string,
  pcbId: string
): void {
  // Note: This broadcasts to all connected clients (global event)
  // For now, using a special 'global' room pattern
  broadcaster.broadcastToRoom('global', 'strap:pcb-assigned', { strapId: strapUid, pcbId });
}

/**
 * Broadcast strap scrapped event
 */
export function broadcastStrapScrapped(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  uid: string,
  scrapReason: string,
  scrappedAt: Date,
  salvagePCB: boolean,
  salvageComponents: string[],
  salvageResults: string[],
  performedBy: string
): void {
  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.scrapped', {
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
export function broadcastBulkScrap(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  successful: Array<{ uid: string; scrapReason: string; salvagePCB: boolean }>,
  totalCount: number,
  successCount: number,
  failureCount: number,
  performedBy: string
): void {
  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.bulk-scrapped', {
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
export function broadcastStrapUnscrapped(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  uid: string,
  restoredStatus: string,
  restoredStepIndex: number,
  performedBy: string
): void {
  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.unscrapped', {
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
export function broadcastStrapCompleted(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  strapUid: string,
  completedBy: string,
  completionMetrics: any
): void {
  broadcaster.broadcastToRoom(`workflow:${workflowId}`, 'strap.completed', {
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
export function broadcastStrapQuarantined(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  strapUid: string,
  reason: string,
  issueDescription: string,
  quarantinedBy: string
): void {
  broadcaster.broadcastToRoom(`workflow:${workflowId}`, 'strap.quarantined', {
    type: 'strap.quarantined',
    strapUid,
    workflowId,
    reason,
    issueDescription,
    quarantinedBy,
    timestamp: new Date(),
  });
}

/**
 * Broadcast step completed event
 */
export function broadcastStepCompleted(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  strapUid: string,
  stepIndex: number,
  stepName: string,
  completedBy: string,
  duration: number
): void {
  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.step.completed', {
    type: 'strap.step.completed',
    strapUid,
    stepIndex,
    stepName,
    completedBy,
    duration,
    timestamp: new Date(),
  });

  logger.debug('Broadcast strap.step.completed event', {
    workflowId,
    room,
    strapUid,
    stepIndex,
    duration,
  });
}

/**
 * Broadcast strap blocked event
 */
export function broadcastStrapBlocked(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  strapUid: string,
  stepIndex: number,
  reason: string,
  blockedBy: string
): void {
  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.blocked', {
    type: 'strap.blocked',
    strapUid,
    stepIndex,
    reason,
    blockedBy,
    timestamp: new Date(),
  });

  logger.debug('Broadcast strap.blocked event', {
    workflowId,
    room,
    strapUid,
    stepIndex,
    reason,
  });
}

/**
 * Broadcast strap unblocked event
 */
export function broadcastStrapUnblocked(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  strapUid: string,
  stepIndex: number,
  unblockedBy: string
): void {
  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.unblocked', {
    type: 'strap.unblocked',
    strapUid,
    stepIndex,
    unblockedBy,
    timestamp: new Date(),
  });

  logger.debug('Broadcast strap.unblocked event', {
    workflowId,
    room,
    strapUid,
    stepIndex,
  });
}

/**
 * Broadcast step skipped event
 */
export function broadcastStepSkipped(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  strapUid: string,
  stepIndex: number,
  reason: string,
  skippedBy: string
): void {
  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.step.skipped', {
    type: 'strap.step.skipped',
    strapUid,
    stepIndex,
    reason,
    skippedBy,
    timestamp: new Date(),
  });

  logger.debug('Broadcast strap.step.skipped event', {
    workflowId,
    room,
    strapUid,
    stepIndex,
    reason,
  });
}

/**
 * Broadcast step undone event
 */
export function broadcastStepUndone(
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  strapUid: string,
  stepIndex: number,
  reason: string,
  undoneBy: string
): void {
  const room = `workflow:${workflowId}`;
  broadcaster.broadcastToRoom(room, 'strap.step.undone', {
    type: 'strap.step.undone',
    strapUid,
    stepIndex,
    reason,
    undoneBy,
    timestamp: new Date(),
  });

  logger.debug('Broadcast strap.step.undone event', {
    workflowId,
    room,
    strapUid,
    stepIndex,
    reason,
  });
}
