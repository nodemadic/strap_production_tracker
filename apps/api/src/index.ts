import dotenv from 'dotenv';
import app from './app';
import { logger } from './utils/logger';
import { config } from './utils/config';

// Load environment variables
dotenv.config();

// Start server only if not in test mode
if (config.nodeEnv !== 'test') {
  app.listen(config.port, () => {
    logger.info(`API server running on port ${config.port}`);
    logger.info(`Environment: ${config.nodeEnv}`);
  });
}

export default app;
// Test pre-commit hook
