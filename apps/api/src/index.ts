import dotenv from 'dotenv';
import { createServer } from 'http';
import app from './app';
import { logger } from './utils/logger';
import { config } from './utils/config';
import { createBroadcaster } from './websocket/broadcaster-factory';
import { setBroadcaster } from './services/strap.service';

// Load environment variables
dotenv.config();

// Create HTTP server
const httpServer = createServer(app);

// Initialize broadcaster based on config (noop for local, apigateway for prod)
const broadcaster = createBroadcaster();
setBroadcaster(broadcaster);

// Start server only if not in test mode
if (config.nodeEnv !== 'test') {
  httpServer.listen(config.port, () => {
    logger.info(`API server running on port ${config.port}`);
    logger.info(`Environment: ${config.nodeEnv}`);
    logger.info(`WebSocket provider: ${config.websocketProvider}`);
  });
}

export default app;
