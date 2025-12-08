/**
 * API Server Entry Point (Local Development Only)
 *
 * Story 6.5.1: Updated to use WebSocketBroadcaster abstraction
 * Story 6.6.10: Added LocalWSAdapter support for CQRS environment parity
 *
 * Note: This file is ONLY used for local development (Docker).
 * AWS Lambda uses handlers/api.ts directly.
 */

import dotenv from 'dotenv';
import { createServer } from 'http';
import app from './app';
import { logger } from './utils/logger';
import { config } from './utils/config';
import { createBroadcaster, setBroadcaster, getLocalWSAdapter } from './websocket/broadcaster-factory';

// Load environment variables
dotenv.config();

// Create HTTP server
const httpServer = createServer(app);

// WebSocket port for LocalWSAdapter (separate from API port)
const wsPort = parseInt(process.env.WS_PORT || '3001', 10);

if (config.nodeEnv !== 'test') {
  // Create and set the broadcaster based on WEBSOCKET_PROVIDER env var
  try {
    if (config.websocketProvider === 'local') {
      // Use LocalWSAdapter for CQRS environment parity (Story 6.6.10)
      // This mirrors the API Gateway WebSocket behavior for local dev
      const broadcaster = createBroadcaster();
      setBroadcaster(broadcaster);

      // Start LocalWSAdapter on separate port for WebSocket connections
      // Using standalone port mode with root path (matches VITE_WS_URL=ws://localhost:3001)
      const wsAdapter = getLocalWSAdapter();
      if (wsAdapter) {
        wsAdapter.start({ port: wsPort, path: '/' }).then(() => {
          logger.info(`WebSocket server (LocalWSAdapter) running on port ${wsPort}`);
        }).catch((error: Error) => {
          logger.error('Failed to start LocalWSAdapter', { error: error.message });
        });
      }

      logger.info('WebSocket broadcaster initialized', {
        provider: config.websocketProvider,
        wsPort,
      });
    } else {
      // noop or apigateway providers
      // Note: apigateway provider is for AWS Lambda only (doesn't use index.ts)
      const broadcaster = createBroadcaster();
      setBroadcaster(broadcaster);
      logger.info('WebSocket broadcaster initialized', {
        provider: config.websocketProvider,
      });
    }
  } catch (error) {
    logger.error('Failed to initialize WebSocket broadcaster', { error });
    // Fall back to no-op broadcaster for resilience
    const { NoOpBroadcaster } = require('./websocket/noop-broadcaster');
    setBroadcaster(new NoOpBroadcaster());
    logger.warn('Falling back to NoOpBroadcaster');
  }
}

// Start server only if not in test mode
if (config.nodeEnv !== 'test') {
  httpServer.listen(config.port, () => {
    logger.info(`API server running on port ${config.port}`);
    logger.info(`Environment: ${config.nodeEnv}`);
    logger.info(`WebSocket provider: ${config.websocketProvider}`);
  });
}

export default app;
