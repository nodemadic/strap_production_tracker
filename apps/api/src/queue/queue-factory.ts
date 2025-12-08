/**
 * Queue Factory
 * Story 6.6.6: Local Write Queue Implementation
 *
 * Factory for creating WriteQueue instances based on environment configuration.
 * Provides environment parity by using the same interface for local and AWS.
 */

import { WriteQueue } from './write-queue.interface';
import { LocalWriteQueue, LocalWriteQueueOptions } from './local-write-queue';
import { SQSWriteQueue } from './sqs-write-queue';
import { config } from '../utils/config';
import { logger } from '../utils/logger';

/**
 * Queue provider types
 */
export type QueueProvider = 'local' | 'sqs';

/**
 * Singleton instance for queue reuse
 */
let queueInstance: WriteQueue | null = null;

/**
 * Get or create a WriteQueue instance
 *
 * Uses singleton pattern to ensure single queue across the application.
 * Provider is determined by QUEUE_PROVIDER environment variable.
 *
 * @param options - Optional configuration for LocalWriteQueue
 * @returns WriteQueue instance
 */
export function getWriteQueue(options?: LocalWriteQueueOptions): WriteQueue {
  if (queueInstance) {
    return queueInstance;
  }

  const provider = config.queueProvider as QueueProvider;

  logger.info('Creating WriteQueue instance', { provider });

  switch (provider) {
    case 'sqs':
      queueInstance = new SQSWriteQueue();
      break;

    case 'local':
    default:
      queueInstance = new LocalWriteQueue(options);
      break;
  }

  return queueInstance;
}

/**
 * Create a new WriteQueue instance (non-singleton)
 *
 * Useful for testing or when you need isolated queue instances.
 *
 * @param provider - Queue provider type
 * @param options - Optional configuration for LocalWriteQueue
 * @returns New WriteQueue instance
 */
export function createWriteQueue(
  provider: QueueProvider,
  options?: LocalWriteQueueOptions
): WriteQueue {
  logger.debug('Creating new WriteQueue instance', { provider });

  switch (provider) {
    case 'sqs':
      return new SQSWriteQueue();

    case 'local':
    default:
      return new LocalWriteQueue(options);
  }
}

/**
 * Reset the singleton queue instance
 *
 * Useful for testing cleanup.
 */
export async function resetWriteQueue(): Promise<void> {
  if (queueInstance) {
    await queueInstance.stop();
    queueInstance = null;
    logger.debug('WriteQueue singleton reset');
  }
}

/**
 * Check if we're using local queue provider
 */
export function isLocalQueue(): boolean {
  return config.queueProvider === 'local';
}

/**
 * Check if we're using SQS queue provider
 */
export function isSQSQueue(): boolean {
  return config.queueProvider === 'sqs';
}
