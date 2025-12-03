/**
 * WebSocket Module Exports
 *
 * Barrel file for clean imports of WebSocket-related functionality.
 *
 * @module websocket
 *
 * @example
 * ```typescript
 * import {
 *   WebSocketBroadcaster,
 *   SocketIOBroadcaster,
 *   NoOpBroadcaster,
 *   createBroadcaster
 * } from './websocket';
 * ```
 */

// Interface
export type { WebSocketBroadcaster } from './broadcaster.interface';

// Implementations
export { SocketIOBroadcaster } from './socket-io-broadcaster';
export { NoOpBroadcaster } from './noop-broadcaster';

// Factory
export { createBroadcaster } from './broadcaster-factory';

// Server (existing)
export { initializeWebSocketServer, getWorkflowRoom } from './server';

// Handlers (existing)
export {
  registerKanbanHandlers,
  broadcastStrapMoved,
  broadcastStrapUpdated,
  broadcastStrapCreated,
  broadcastStrapScrapped,
  broadcastStepCompleted,
  broadcastStrapBlocked,
  broadcastStrapUnblocked,
  broadcastStepSkipped,
  broadcastStepUndone,
} from './handlers';
