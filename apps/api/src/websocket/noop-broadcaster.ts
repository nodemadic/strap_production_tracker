/**
 * No-Op Broadcaster Implementation
 *
 * A no-operation implementation of WebSocketBroadcaster for testing and offline mode.
 * All broadcast methods complete successfully without sending any messages.
 *
 * @module websocket/noop-broadcaster
 */

import { logger } from '../utils/logger';
import type { WebSocketBroadcaster } from './broadcaster.interface';

/**
 * No-operation implementation of WebSocketBroadcaster.
 *
 * Use this implementation when:
 * - Running unit tests that don't need real WebSocket communication
 * - Running the API in offline/local development mode without WebSocket
 * - Disabling WebSocket functionality via environment configuration
 *
 * @example
 * ```typescript
 * const broadcaster = new NoOpBroadcaster();
 * await broadcaster.broadcastToRoom('workflow:123', 'strap.moved', data); // Does nothing
 * console.log(broadcaster.isConnected()); // false
 * ```
 */
export class NoOpBroadcaster implements WebSocketBroadcaster {
  constructor() {
    logger.debug('NoOpBroadcaster initialized - WebSocket broadcasts disabled');
  }

  /**
   * No-op implementation of broadcastToRoom.
   * Logs the broadcast attempt but does not send any messages.
   *
   * @param room - The room name (not used)
   * @param event - The event name (logged for debugging)
   * @param _data - The event payload (not used)
   */
  async broadcastToRoom(room: string, event: string, _data: unknown): Promise<void> {
    logger.debug('NoOpBroadcaster: broadcastToRoom (no-op)', {
      room,
      event,
    });
  }

  /**
   * No-op implementation of broadcastToUser.
   * Logs the broadcast attempt but does not send any messages.
   *
   * @param userId - The user ID (logged for debugging)
   * @param event - The event name (logged for debugging)
   * @param _data - The event payload (not used)
   */
  async broadcastToUser(userId: string, event: string, _data: unknown): Promise<void> {
    logger.debug('NoOpBroadcaster: broadcastToUser (no-op)', {
      userId,
      event,
    });
  }

  /**
   * Always returns false since NoOpBroadcaster is not connected to any transport.
   *
   * @returns `false` - NoOpBroadcaster is never "connected"
   */
  isConnected(): boolean {
    return false;
  }
}
