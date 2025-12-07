/**
 * Socket.io Broadcaster Implementation
 *
 * Wraps Socket.io Server to implement the WebSocketBroadcaster interface.
 * Used for local development and Docker-based deployments.
 *
 * @module websocket/socket-io-broadcaster
 */

import { Server as SocketIOServer } from 'socket.io';
import { logger } from '../utils/logger';
import type { WebSocketBroadcaster } from './broadcaster.interface';

/**
 * Socket.io implementation of WebSocketBroadcaster.
 *
 * Wraps the existing Socket.io server to provide a consistent interface
 * that can be swapped with other implementations (e.g., API Gateway WebSocket).
 *
 * @example
 * ```typescript
 * const io = new SocketIOServer(httpServer);
 * const broadcaster = new SocketIOBroadcaster(io);
 * await broadcaster.broadcastToRoom('workflow:123', 'strap.moved', data);
 * ```
 */
export class SocketIOBroadcaster implements WebSocketBroadcaster {
  private io: SocketIOServer;

  constructor(io: SocketIOServer) {
    this.io = io;
    logger.debug('SocketIOBroadcaster initialized');
  }

  /**
   * Broadcast an event to all clients in a specific room.
   *
   * @param room - The room name to broadcast to (e.g., 'workflow:abc-123')
   * @param event - The event name (e.g., 'strap.moved', 'strap.created')
   * @param data - The event payload data
   */
  async broadcastToRoom(room: string, event: string, data: unknown): Promise<void> {
    this.io.to(room).emit(event, data);
    logger.debug('SocketIOBroadcaster: broadcastToRoom', {
      room,
      event,
    });
  }

  /**
   * Broadcast an event to a specific user across all their connections.
   *
   * Socket.io doesn't have built-in user tracking, so this uses the user room pattern.
   * Users should join a room named `user:{userId}` on connection.
   *
   * @param userId - The user ID to broadcast to
   * @param event - The event name
   * @param data - The event payload data
   */
  async broadcastToUser(userId: string, event: string, data: unknown): Promise<void> {
    const userRoom = `user:${userId}`;
    this.io.to(userRoom).emit(event, data);
    logger.debug('SocketIOBroadcaster: broadcastToUser', {
      userId,
      userRoom,
      event,
    });
  }

  /**
   * Check if the broadcaster is active and can send messages.
   *
   * @returns `true` if the Socket.io server is connected and has the engine running
   */
  isConnected(): boolean {
    return this.io !== null && this.io.engine !== undefined;
  }
}
