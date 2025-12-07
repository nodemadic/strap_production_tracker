/**
 * API Server Entry Point
 *
 * Story 6.5.1: Updated to use WebSocketBroadcaster abstraction
 */

import dotenv from 'dotenv';
import { createServer } from 'http';
import app from './app';
import { logger } from './utils/logger';
import { config } from './utils/config';
import { initializeWebSocketServer } from './websocket/server';
import { createBroadcaster, setBroadcaster } from './websocket/broadcaster-factory';

// Load environment variables
dotenv.config();

// Create HTTP server
const httpServer = createServer(app);

// Initialize WebSocket server and broadcaster
let io: ReturnType<typeof initializeWebSocketServer> | null = null;

if (config.nodeEnv !== 'test') {
  // Initialize Socket.io server (for local dev)
  io = initializeWebSocketServer(httpServer);

  // Create and set the broadcaster based on WEBSOCKET_PROVIDER env var
  // Default is 'socketio' for local development
  try {
    const broadcaster = createBroadcaster(io);
    setBroadcaster(broadcaster);
    logger.info('WebSocket broadcaster initialized', {
      provider: config.websocketProvider,
    });
  } catch (error) {
    logger.error('Failed to initialize WebSocket broadcaster', { error });
    // Fall back to no-op broadcaster for resilience
    const { NoOpBroadcaster } = require('./websocket/noop-broadcaster');
    setBroadcaster(new NoOpBroadcaster());
    logger.warn('Falling back to NoOpBroadcaster');
  }
}

// Export io instance for backwards compatibility
export { io };

// Start server only if not in test mode
if (config.nodeEnv !== 'test') {
  httpServer.listen(config.port, () => {
    logger.info(`API server running on port ${config.port}`);
    logger.info(`Environment: ${config.nodeEnv}`);
    logger.info(`WebSocket provider: ${config.websocketProvider}`);
  });
}

export default app;
