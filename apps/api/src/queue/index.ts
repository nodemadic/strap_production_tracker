/**
 * Queue Module
 * Story 6.6.6: Local Write Queue Implementation
 *
 * Re-exports all queue-related types and functions for easy importing.
 *
 * @example
 * import { getWriteQueue, WriteMessage, WriteQueue } from './queue';
 *
 * const queue = getWriteQueue();
 * await queue.enqueue({
 *   id: 'msg-123',
 *   operation: 'create',
 *   entity: 'strap',
 *   payload: { ... },
 *   timestamp: new Date(),
 * });
 */

// Interface and types
export type {
  WriteQueue,
  WriteMessage,
  WriteOperation,
  ProcessResult,
  MessageHandler,
  QueueMetrics,
} from './write-queue.interface';

// Implementations
export { LocalWriteQueue, type LocalWriteQueueOptions } from './local-write-queue';
export { SQSWriteQueue } from './sqs-write-queue';

// Factory
export {
  getWriteQueue,
  createWriteQueue,
  resetWriteQueue,
  isLocalQueue,
  isSQSQueue,
  type QueueProvider,
} from './queue-factory';
