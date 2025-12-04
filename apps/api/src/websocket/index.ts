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
 *   ApiGatewayBroadcaster,
 *   NoOpBroadcaster,
 *   createBroadcaster
 * } from './websocket';
 * ```
 */

// Interface
export type { WebSocketBroadcaster } from './broadcaster.interface';

// Implementations
export { ApiGatewayBroadcaster } from './api-gateway-broadcaster';
export { NoOpBroadcaster } from './noop-broadcaster';

// Factory
export { createBroadcaster } from './broadcaster-factory';
