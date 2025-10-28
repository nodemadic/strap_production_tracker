import { Server as SocketIOServer, Socket } from 'socket.io';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';
import { getWorkflowRoom } from './server';
import type {
  StrapMovedEvent,
  StrapUpdatedEvent,
  StrapCreatedEvent,
  StrapScrappedEvent,
} from '@strap-tracker/shared/types';

/**
 * Register kanban-related event handlers for a socket connection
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
 * @param io Socket.IO server instance
 * @param workflowId Workflow ID
 * @param event Strap moved event data
 */
export const broadcastStrapMoved = (
  io: SocketIOServer,
  workflowId: string,
  event: StrapMovedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  io.to(room).emit('strap.moved', event);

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
 * @param io Socket.IO server instance
 * @param workflowId Workflow ID
 * @param event Strap updated event data
 */
export const broadcastStrapUpdated = (
  io: SocketIOServer,
  workflowId: string,
  event: StrapUpdatedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  io.to(room).emit('strap.updated', event);

  logger.debug('Broadcast strap.updated event', {
    workflowId,
    room,
    strapUid: event.strapUid,
    updates: Object.keys(event.updates),
  });
};

/**
 * Broadcast strap created event to workflow room
 * @param io Socket.IO server instance
 * @param workflowId Workflow ID
 * @param event Strap created event data
 */
export const broadcastStrapCreated = (
  io: SocketIOServer,
  workflowId: string,
  event: StrapCreatedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  io.to(room).emit('strap.created', event);

  logger.debug('Broadcast strap.created event', {
    workflowId,
    room,
    strapUid: event.strap.uid,
  });
};

/**
 * Broadcast strap scrapped event to workflow room
 * @param io Socket.IO server instance
 * @param workflowId Workflow ID
 * @param event Strap scrapped event data
 */
export const broadcastStrapScrapped = (
  io: SocketIOServer,
  workflowId: string,
  event: StrapScrappedEvent
) => {
  const room = getWorkflowRoom(workflowId);
  io.to(room).emit('strap.scrapped', event);

  logger.debug('Broadcast strap.scrapped event', {
    workflowId,
    room,
    strapUid: event.strapUid,
    reason: event.reason,
  });
};
