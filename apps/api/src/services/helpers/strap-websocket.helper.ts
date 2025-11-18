/**
 * Strap WebSocket Helper
 * Handles WebSocket event broadcasting for strap operations
 */

import type { Server as SocketIOServer } from 'socket.io';
import { StrapMovedEvent, Workflow, Strap } from '@strap-tracker/shared/types';
import { logger } from '../../utils/logger';

/**
 * Broadcast strap moved event
 */
export function broadcastStrapMoved(
  io: SocketIOServer,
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
  io.to(room).emit('strap.moved', event);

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
  io: SocketIOServer,
  workflowId: string,
  strap: any
): void {
  const room = `workflow:${workflowId}`;
  io.to(room).emit('strap.created', {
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
  io: SocketIOServer,
  workflowId: string,
  count: number,
  uids: string[]
): void {
  const room = `workflow:${workflowId}`;
  io.to(room).emit('strap.batch.created', {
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
  io: SocketIOServer,
  strapUid: string,
  pcbId: string
): void {
  io.emit('strap:pcb-assigned', { strapId: strapUid, pcbId });
}

/**
 * Broadcast strap scrapped event
 */
export function broadcastStrapScrapped(
  io: SocketIOServer,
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
  io.to(room).emit('strap.scrapped', {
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
  io: SocketIOServer,
  workflowId: string,
  successful: Array<{ uid: string; scrapReason: string; salvagePCB: boolean }>,
  totalCount: number,
  successCount: number,
  failureCount: number,
  performedBy: string
): void {
  const room = `workflow:${workflowId}`;
  io.to(room).emit('strap.bulk-scrapped', {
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
  io: SocketIOServer,
  workflowId: string,
  uid: string,
  restoredStatus: string,
  restoredStepIndex: number,
  performedBy: string
): void {
  const room = `workflow:${workflowId}`;
  io.to(room).emit('strap.unscrapped', {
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
  io: SocketIOServer,
  workflowId: string,
  strapUid: string,
  completedBy: string,
  completionMetrics: any
): void {
  io.to(`workflow-${workflowId}`).emit('strap.completed', {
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
  io: SocketIOServer,
  workflowId: string,
  strapUid: string,
  reason: string,
  issueDescription: string,
  quarantinedBy: string
): void {
  io.to(`workflow-${workflowId}`).emit('strap.quarantined', {
    type: 'strap.quarantined',
    strapUid,
    workflowId,
    reason,
    issueDescription,
    quarantinedBy,
    timestamp: new Date(),
  });
}
