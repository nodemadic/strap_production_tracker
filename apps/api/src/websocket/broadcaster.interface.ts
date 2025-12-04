/**
 * WebSocket Broadcaster Interface
 *
 * Defines the contract for broadcasting real-time events to connected clients.
 * This abstraction allows swapping implementations (API Gateway WebSocket, NoOp, etc.)
 * without modifying business logic.
 *
 * @module websocket/broadcaster.interface
 */

/**
 * Interface for WebSocket broadcasting operations.
 *
 * Implementations should handle the actual transport mechanism (API Gateway WebSocket, NoOp)
 * while consumers use this interface for a transport-agnostic API.
 *
 * @example
 * ```typescript
 * // Using with API Gateway WebSocket (production)
 * const broadcaster: WebSocketBroadcaster = new ApiGatewayBroadcaster(config);
 * await broadcaster.broadcastToRoom('workflow:123', 'strap.moved', eventData);
 *
 * // Using no-op for local development/testing
 * const broadcaster: WebSocketBroadcaster = new NoOpBroadcaster();
 * await broadcaster.broadcastToRoom('workflow:123', 'strap.moved', eventData); // Does nothing
 * ```
 */
export interface WebSocketBroadcaster {
  /**
   * Broadcast an event to all clients in a specific room.
   *
   * Room naming convention: `workflow:{workflowId}` for workflow-specific events.
   *
   * @param room - The room name to broadcast to (e.g., 'workflow:abc-123')
   * @param event - The event name (e.g., 'strap.moved', 'strap.created')
   * @param data - The event payload data
   * @returns Promise that resolves when the broadcast is complete
   *
   * @example
   * ```typescript
   * await broadcaster.broadcastToRoom(
   *   'workflow:abc-123',
   *   'strap.moved',
   *   { strapUid: 'S001', fromStep: 0, toStep: 1 }
   * );
   * ```
   */
  broadcastToRoom(room: string, event: string, data: unknown): Promise<void>;

  /**
   * Broadcast an event to a specific user across all their connections.
   *
   * Useful for user-targeted notifications that should reach all of a user's
   * active sessions/devices.
   *
   * @param userId - The user ID to broadcast to
   * @param event - The event name
   * @param data - The event payload data
   * @returns Promise that resolves when the broadcast is complete
   *
   * @example
   * ```typescript
   * await broadcaster.broadcastToUser(
   *   'user-uuid-123',
   *   'notification',
   *   { message: 'Your task is complete' }
   * );
   * ```
   */
  broadcastToUser(userId: string, event: string, data: unknown): Promise<void>;

  /**
   * Check if the broadcaster is active and can send messages.
   *
   * @returns `true` if the broadcaster is connected and operational, `false` otherwise
   *
   * @example
   * ```typescript
   * if (broadcaster.isConnected()) {
   *   await broadcaster.broadcastToRoom('workflow:123', 'event', data);
   * } else {
   *   logger.warn('WebSocket broadcaster not connected, skipping broadcast');
   * }
   * ```
   */
  isConnected(): boolean;
}
