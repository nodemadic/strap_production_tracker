/**
 * Socket.IO Broadcaster Implementation
 *
 * Implements WebSocketBroadcaster interface using Socket.io for real-time communication.
 *
 * @module websocket/socket-io-broadcaster
 */

import { Server as SocketIOServer } from 'socket.io';
import { logger } from '../utils/logger';
import type { WebSocketBroadcaster } from './broadcaster.interface';

/**
 * Socket.io implementation of WebSocketBroadcaster.
 *
 * Wraps the Socket.io Server instance and provides broadcast functionality
 * through the standardized WebSocketBroadcaster interface.
 *
 * @example
 * ```typescript
 * const io = new Server(httpServer);
 * const broadcaster = new SocketIOBroadcaster(io);
 * await broadcaster.broadcastToRoom('workflow:123', 'strap.moved', eventData);
 * ```
 */
export class SocketIOBroadcaster implements WebSocketBroadcaster {
  private readonly io: SocketIOServer;

  /**
   * Create a new SocketIOBroadcaster instance.
   *
   * @param io - The Socket.io Server instance to use for broadcasting
   */
  constructor(io: SocketIOServer) {
    this.io = io;
    logger.debug('SocketIOBroadcaster initialized');
  }

  /**
   * Broadcast an event to all clients in a specific room.
   *
   * @param room - The room name to broadcast to
   * @param event - The event name
   * @param data - The event payload data
   */
  async broadcastToRoom(room: string, event: string, data: unknown): Promise<void> {
    logger.debug('Broadcasting to room', {
      room,
      event,
      dataType: typeof data,
    });

    this.io.to(room).emit(event, data);
  }

  /**
   * Broadcast an event to a specific user across all their connections.
   *
   * Uses the user-specific room pattern `user:{userId}` for targeting.
   * Note: Clients must join their user room on connection for this to work.
   *
   * @param userId - The user ID to broadcast to
   * @param event - The event name
   * @param data - The event payload data
   */
  async broadcastToUser(userId: string, event: string, data: unknown): Promise<void> {
    const userRoom = `user:${userId}`;

    logger.debug('Broadcasting to user', {
      userId,
      userRoom,
      event,
      dataType: typeof data,
    });

    this.io.to(userRoom).emit(event, data);
  }

  /**
   * Check if the broadcaster is connected and operational.
   *
   * @returns `true` since Socket.io server is available when this instance exists
   */
  isConnected(): boolean {
    return true;
  }
}
