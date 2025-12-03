import { Server as SocketIOServer, Socket } from 'socket.io';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';
import { getWorkflowRoom } from './server';
import type { WebSocketBroadcaster } from './broadcaster.interface';
import type {
  StrapMovedEvent,
  StrapUpdatedEvent,
  StrapCreatedEvent,
  StrapScrappedEvent,
  StrapStepCompletedEvent,
  StrapBlockedEvent,
  StrapUnblockedEvent,
  StrapStepSkippedEvent,
  StrapStepUndoneEvent,
} from '@strap-tracker/shared/types';

/**
 * Register kanban-related event handlers for a socket connection
 * Note: Room join/leave handlers use Socket.io directly (client-facing operations)
 * @param _io Socket.IO server instance (unused in handlers, used by broadcast functions)
 * @param socket Connected socket
 */
export const registerKanbanHandlers = (_io: SocketIOServer, socket: Socket) => {
  const userId = socket.data.userId;
  const userName = socket.data.userName;

  /**
   * Join workflow room to receive updates for specific workflow
   */
  socket.on('join-workflow', async (workflowId: string) => {
    // Validate input
    if (!workflowId || typeof workflowId !== 'string') {
      logger.warn('Invalid workflow ID in join-workflow', { socketId: socket.id, userId });
      socket.emit('error', { message: 'Invalid workflow ID' });
      return;
    }

    try {
      // Verify workflow exists (authorization check)
      const workflow = await prisma.workflow.findUnique({
        where: { id: workflowId },
        select: { id: true },
      });

      if (!workflow) {
        logger.warn('Attempt to join non-existent workflow', {
          socketId: socket.id,
          userId,
          userName,
          workflowId,
        });
        socket.emit('error', { message: 'Workflow not found' });
        return;
      }

      // Authorization check passed - all authenticated users can view workflows per AC
      // Future enhancement: Add role-based restrictions if needed
      // if (!canUserViewWorkflow(socket.data.role, workflow)) { ... }

      const room = getWorkflowRoom(workflowId);
      socket.join(room);

      logger.info('Client joined workflow room', {
        socketId: socket.id,
        userId,
        userName,
        workflowId,
        room,
      });

      socket.emit('joined-workflow', { workflowId });
    } catch (error) {
      logger.error('Error joining workflow room', {
        socketId: socket.id,
        userId,
        workflowId,
        error: error instanceof Error ? error.message : String(error),
      });
      socket.emit('error', { message: 'Failed to join workflow' });
    }
  });

  /**
   * Leave workflow room
   */
  socket.on('leave-workflow', (workflowId: string) => {
    if (!workflowId || typeof workflowId !== 'string') {
      logger.warn('Invalid workflow ID in leave-workflow', { socketId: socket.id, userId });
      return;
    }

    const room = getWorkflowRoom(workflowId);
    socket.leave(room);

    logger.info('Client left workflow room', {
      socketId: socket.id,
      userId,
      userName,
      workflowId,
      room,
    });

    socket.emit('left-workflow', { workflowId });
  });
};

/**
 * Broadcast strap moved event to workflow room
 * @param broadcaster WebSocketBroadcaster instance
 * @param workflowId Workflow ID
 * @param event Strap moved event data
 */
export const broadcastStrapMoved = (
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  event: StrapMovedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  broadcaster.broadcastToRoom(room, 'strap.moved', event);

  logger.debug('Broadcast strap.moved event', {
    workflowId,
    room,
    strapUid: event.strapUid,
    fromStep: event.fromStep,
    toStep: event.toStep,
  });
};

/**
 * Broadcast strap updated event to workflow room
 * @param broadcaster WebSocketBroadcaster instance
 * @param workflowId Workflow ID
 * @param event Strap updated event data
 */
export const broadcastStrapUpdated = (
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  event: StrapUpdatedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  broadcaster.broadcastToRoom(room, 'strap.updated', event);

  logger.debug('Broadcast strap.updated event', {
    workflowId,
    room,
    strapUid: event.strapUid,
    updates: Object.keys(event.updates),
  });
};

/**
 * Broadcast strap created event to workflow room
 * @param broadcaster WebSocketBroadcaster instance
 * @param workflowId Workflow ID
 * @param event Strap created event data
 */
export const broadcastStrapCreated = (
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  event: StrapCreatedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  broadcaster.broadcastToRoom(room, 'strap.created', event);

  logger.debug('Broadcast strap.created event', {
    workflowId,
    room,
    strapUid: event.strap.uid,
  });
};

/**
 * Broadcast strap scrapped event to workflow room
 * @param broadcaster WebSocketBroadcaster instance
 * @param workflowId Workflow ID
 * @param event Strap scrapped event data
 */
export const broadcastStrapScrapped = (
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  event: StrapScrappedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  broadcaster.broadcastToRoom(room, 'strap.scrapped', event);

  logger.debug('Broadcast strap.scrapped event', {
    workflowId,
    room,
    strapUid: event.strapUid,
    reason: event.reason,
  });
};

/**
 * Story 4.4: Production Step Execution - Task 3
 * Broadcast functions for step execution events
 */

/**
 * Broadcast step completed event to workflow room
 * @param broadcaster WebSocketBroadcaster instance
 * @param workflowId Workflow ID
 * @param event Step completed event data
 */
export const broadcastStepCompleted = (
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  event: StrapStepCompletedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  broadcaster.broadcastToRoom(room, 'strap.step.completed', event);

  logger.debug('Broadcast strap.step.completed event', {
    workflowId,
    room,
    strapUid: event.strapUid,
    stepIndex: event.stepIndex,
    duration: event.duration,
  });
};

/**
 * Broadcast strap blocked event to workflow room
 * @param broadcaster WebSocketBroadcaster instance
 * @param workflowId Workflow ID
 * @param event Strap blocked event data
 */
export const broadcastStrapBlocked = (
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  event: StrapBlockedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  broadcaster.broadcastToRoom(room, 'strap.blocked', event);

  logger.debug('Broadcast strap.blocked event', {
    workflowId,
    room,
    strapUid: event.strapUid,
    reason: event.reason,
  });
};

/**
 * Broadcast strap unblocked event to workflow room
 * @param broadcaster WebSocketBroadcaster instance
 * @param workflowId Workflow ID
 * @param event Strap unblocked event data
 */
export const broadcastStrapUnblocked = (
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  event: StrapUnblockedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  broadcaster.broadcastToRoom(room, 'strap.unblocked', event);

  logger.debug('Broadcast strap.unblocked event', {
    workflowId,
    room,
    strapUid: event.strapUid,
    notes: event.notes,
  });
};

/**
 * Broadcast step skipped event to workflow room
 * @param broadcaster WebSocketBroadcaster instance
 * @param workflowId Workflow ID
 * @param event Step skipped event data
 */
export const broadcastStepSkipped = (
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  event: StrapStepSkippedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  broadcaster.broadcastToRoom(room, 'strap.step.skipped', event);

  logger.debug('Broadcast strap.step.skipped event', {
    workflowId,
    room,
    strapUid: event.strapUid,
    stepIndex: event.stepIndex,
    reason: event.reason,
  });
};

/**
 * Broadcast step undone event to workflow room
 * @param broadcaster WebSocketBroadcaster instance
 * @param workflowId Workflow ID
 * @param event Step undone event data
 */
export const broadcastStepUndone = (
  broadcaster: WebSocketBroadcaster,
  workflowId: string,
  event: StrapStepUndoneEvent
) => {
  const room = getWorkflowRoom(workflowId);
  broadcaster.broadcastToRoom(room, 'strap.step.undone', event);

  logger.debug('Broadcast strap.step.undone event', {
    workflowId,
    room,
    strapUid: event.strapUid,
    fromStepIndex: event.fromStepIndex,
    toStepIndex: event.toStepIndex,
    reason: event.reason,
  });
};
