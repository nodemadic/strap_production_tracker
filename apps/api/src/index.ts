import dotenv from 'dotenv';
import { createServer } from 'http';
import app from './app';
import { logger } from './utils/logger';
import { config } from './utils/config';
import { initializeWebSocketServer } from './websocket/server';
import { createBroadcaster } from './websocket/broadcaster-factory';
import { setBroadcaster } from './services/strap.service';

// Load environment variables
dotenv.config();

// Create HTTP server
const httpServer = createServer(app);

// Initialize WebSocket server and broadcaster
let io: ReturnType<typeof initializeWebSocketServer> | null = null;
if (config.nodeEnv !== 'test') {
  io = initializeWebSocketServer(httpServer);
  // Create broadcaster from factory and inject into services
  const broadcaster = createBroadcaster(io);
  setBroadcaster(broadcaster);
}

// Export io instance for use in controllers/services (if needed for direct socket operations)
export { io };

// Start server only if not in test mode
if (config.nodeEnv !== 'test') {
  httpServer.listen(config.port, () => {
    logger.info(`API server running on port ${config.port}`);
    logger.info(`Environment: ${config.nodeEnv}`);
    logger.info('WebSocket server initialized');
  });
}

export default app;
