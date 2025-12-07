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
 *   createBroadcaster,
 *   setBroadcaster,
 *   getBroadcaster
 * } from './websocket';
 * ```
 */

// Interface
export type { WebSocketBroadcaster } from './broadcaster.interface';

// Implementations (local dev only - ApiGatewayBroadcaster uses dynamic import)
export { SocketIOBroadcaster } from './socket-io-broadcaster';
export { NoOpBroadcaster } from './noop-broadcaster';
// ApiGatewayBroadcaster is available via createBroadcasterAsync() to avoid loading AWS SDK in local dev

// Factory and global accessors
export {
  createBroadcaster,
  createBroadcasterAsync,
  setBroadcaster,
  getBroadcaster,
  type BroadcasterProvider,
} from './broadcaster-factory';

// Existing exports - server and handlers
export { initializeWebSocketServer, getWorkflowRoom } from './server';
export { registerKanbanHandlers } from './handlers';
export { authenticateSocket } from './middleware';
