/**
 * Local Write Queue
 * Story 6.6.6: Local Write Queue Implementation
 *
 * In-memory FIFO queue for local development that mirrors SQS FIFO behavior.
 * Processes messages one at a time with retry logic.
 */

import { EventEmitter } from 'events';
import {
  WriteQueue,
  WriteMessage,
  MessageHandler,
  QueueMetrics,
} from './write-queue.interface';
import { logger } from '../utils/logger';

/**
 * Configuration options for LocalWriteQueue
 */
export interface LocalWriteQueueOptions {
  /** Maximum retry attempts before moving to DLQ (default: 3) */
  maxRetries?: number;
  /** Delay between retries in milliseconds (default: 1000) */
  retryDelayMs?: number;
  /** Maximum queue size before rejecting new messages (default: 10000) */
  maxQueueSize?: number;
}

/**
 * LocalWriteQueue - In-memory FIFO queue for local development
 *
 * Features:
 * - FIFO ordering with single-consumer pattern
 * - Retry logic matching SQS DLQ behavior (3 attempts)
 * - Event-driven message processing
 * - Graceful shutdown support
 * - Metrics for monitoring
 */
export class LocalWriteQueue implements WriteQueue {
  private queue: WriteMessage[] = [];
  private dlq: WriteMessage[] = []; // Dead Letter Queue for failed messages
  private handler: MessageHandler | null = null;
  private running = false;
  private processing = false;
  private emitter = new EventEmitter();

  // Metrics
  private processedCount = 0;
  private failedCount = 0;
  private totalProcessingTimeMs = 0;

  // Configuration
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;
  private readonly maxQueueSize: number;

  constructor(options: LocalWriteQueueOptions = {}) {
    this.maxRetries = options.maxRetries ?? 3;
    this.retryDelayMs = options.retryDelayMs ?? 1000;
    this.maxQueueSize = options.maxQueueSize ?? 10000;

    logger.info('LocalWriteQueue initialized', {
      maxRetries: this.maxRetries,
      retryDelayMs: this.retryDelayMs,
      maxQueueSize: this.maxQueueSize,
    });
  }

  /**
   * Enqueue a write message for processing
   */
  async enqueue(message: WriteMessage): Promise<void> {
    if (this.queue.length >= this.maxQueueSize) {
      throw new Error(`Queue is full (max size: ${this.maxQueueSize})`);
    }

    // Initialize attempts counter
    const messageWithAttempts: WriteMessage = {
      ...message,
      attempts: message.attempts ?? 0,
    };

    this.queue.push(messageWithAttempts);

    logger.debug('Message enqueued', {
      messageId: message.id,
      operation: message.operation,
      entity: message.entity,
      queueDepth: this.queue.length,
    });

    // Emit event to trigger processing
    this.emitter.emit('message');
  }

  /**
   * Register a message handler
   */
  onMessage(handler: MessageHandler): void {
    if (this.handler) {
      logger.warn('Replacing existing message handler');
    }
    this.handler = handler;
    logger.info('Message handler registered');
  }

  /**
   * Start processing messages from the queue
   */
  async start(): Promise<void> {
    if (this.running) {
      logger.warn('Queue is already running');
      return;
    }

    if (!this.handler) {
      throw new Error('No message handler registered. Call onMessage() first.');
    }

    this.running = true;
    logger.info('LocalWriteQueue started');

    // Set up event listener for new messages
    this.emitter.on('message', () => this.processNext());

    // Process any existing messages
    await this.processNext();
  }

  /**
   * Stop processing and drain the queue gracefully
   */
  async stop(timeoutMs = 5000): Promise<void> {
    if (!this.running) {
      return;
    }

    logger.info('Stopping LocalWriteQueue...');
    this.running = false;

    // Wait for current processing to complete
    if (this.processing) {
      const startTime = Date.now();
      while (this.processing && Date.now() - startTime < timeoutMs) {
        await this.delay(100);
      }

      if (this.processing) {
        logger.warn('Timeout waiting for message processing to complete');
      }
    }

    this.emitter.removeAllListeners('message');
    logger.info('LocalWriteQueue stopped', {
      remainingMessages: this.queue.length,
      dlqMessages: this.dlq.length,
    });
  }

  /**
   * Get current queue metrics
   */
  getMetrics(): QueueMetrics {
    return {
      depth: this.queue.length,
      processed: this.processedCount,
      failed: this.failedCount,
      avgProcessingTimeMs:
        this.processedCount > 0
          ? this.totalProcessingTimeMs / this.processedCount
          : 0,
      isProcessing: this.processing,
    };
  }

  /**
   * Check if queue is running
   */
  isRunning(): boolean {
    return this.running;
  }

  /**
   * Get messages in dead letter queue (for debugging/monitoring)
   */
  getDLQ(): WriteMessage[] {
    return [...this.dlq];
  }

  /**
   * Clear the dead letter queue
   */
  clearDLQ(): void {
    const count = this.dlq.length;
    this.dlq = [];
    logger.info('DLQ cleared', { clearedCount: count });
  }

  /**
   * Process the next message in the queue
   */
  private async processNext(): Promise<void> {
    // Only process if running and not already processing
    if (!this.running || this.processing || this.queue.length === 0) {
      return;
    }

    this.processing = true;
    const message = this.queue.shift()!;
    const startTime = Date.now();

    try {
      logger.debug('Processing message', {
        messageId: message.id,
        operation: message.operation,
        entity: message.entity,
        attempt: (message.attempts ?? 0) + 1,
      });

      const result = await this.handler!(message);

      if (result.success) {
        this.processedCount++;
        this.totalProcessingTimeMs += Date.now() - startTime;

        logger.debug('Message processed successfully', {
          messageId: message.id,
          processingTimeMs: Date.now() - startTime,
        });
      } else {
        await this.handleFailure(message, result.error || 'Unknown error');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      await this.handleFailure(message, errorMessage);
    } finally {
      this.processing = false;

      // Process next message if available
      if (this.running && this.queue.length > 0) {
        // Use setImmediate to prevent stack overflow on large queues
        setImmediate(() => this.processNext());
      }
    }
  }

  /**
   * Handle message processing failure
   */
  private async handleFailure(message: WriteMessage, error: string): Promise<void> {
    const attempts = (message.attempts ?? 0) + 1;

    logger.warn('Message processing failed', {
      messageId: message.id,
      operation: message.operation,
      entity: message.entity,
      attempt: attempts,
      maxRetries: this.maxRetries,
      error,
    });

    if (attempts < this.maxRetries) {
      // Retry: put message back in queue with incremented attempts
      const retryMessage: WriteMessage = {
        ...message,
        attempts,
      };

      // Add delay before retry
      await this.delay(this.retryDelayMs);

      // Re-enqueue for retry (at front of queue to maintain FIFO for this message)
      this.queue.unshift(retryMessage);

      logger.info('Message scheduled for retry', {
        messageId: message.id,
        nextAttempt: attempts + 1,
      });
    } else {
      // Max retries exceeded, move to DLQ
      this.dlq.push({ ...message, attempts });
      this.failedCount++;

      logger.error('Message moved to DLQ after max retries', {
        messageId: message.id,
        operation: message.operation,
        entity: message.entity,
        totalAttempts: attempts,
        error,
      });
    }
  }

  /**
   * Utility function for delays
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
