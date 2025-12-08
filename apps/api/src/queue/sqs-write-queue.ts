/**
 * SQS Write Queue Adapter
 * Story 6.6.6: Local Write Queue Implementation
 *
 * Adapter for AWS SQS FIFO queue that implements the WriteQueue interface.
 * Used in AWS environments (dev/prod) for write serialization.
 */

import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import {
  WriteQueue,
  WriteMessage,
  MessageHandler,
  QueueMetrics,
} from './write-queue.interface';
import { logger } from '../utils/logger';
import { config } from '../utils/config';

/**
 * SQSWriteQueue - AWS SQS FIFO adapter
 *
 * This adapter only handles enqueueing messages.
 * Message consumption is handled by the Writer Lambda triggered by SQS.
 *
 * Features:
 * - FIFO ordering via SQS FIFO queue
 * - Message deduplication via message ID
 * - Single consumer via Lambda reserved concurrency
 */
export class SQSWriteQueue implements WriteQueue {
  private sqsClient: SQSClient;
  private queueUrl: string;
  private messageGroup = 'default'; // FIFO message group for ordering

  // Note: Metrics are limited since SQS handles processing
  private enqueuedCount = 0;

  constructor() {
    this.sqsClient = new SQSClient({
      region: config.awsRegion || 'us-east-1',
    });

    this.queueUrl = config.writeQueueUrl || '';

    if (!this.queueUrl) {
      logger.warn('SQSWriteQueue: WRITE_QUEUE_URL not configured');
    }

    logger.info('SQSWriteQueue initialized', {
      queueUrl: this.queueUrl ? '***configured***' : 'NOT_SET',
      region: config.awsRegion,
    });
  }

  /**
   * Enqueue a write message to SQS FIFO
   */
  async enqueue(message: WriteMessage): Promise<void> {
    if (!this.queueUrl) {
      throw new Error('SQS queue URL not configured');
    }

    const command = new SendMessageCommand({
      QueueUrl: this.queueUrl,
      MessageBody: JSON.stringify(message),
      MessageGroupId: this.messageGroup,
      // Use message ID for deduplication (prevents duplicate processing)
      MessageDeduplicationId: message.id,
    });

    try {
      const result = await this.sqsClient.send(command);
      this.enqueuedCount++;

      logger.debug('Message sent to SQS', {
        messageId: message.id,
        sqsMessageId: result.MessageId,
        operation: message.operation,
        entity: message.entity,
      });
    } catch (error) {
      logger.error('Failed to send message to SQS', {
        messageId: message.id,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Register a message handler
   * Note: For SQS, message handling is done by the Writer Lambda.
   * This method is a no-op but required by the interface.
   */
  onMessage(_handler: MessageHandler): void {
    logger.debug('SQSWriteQueue: onMessage called (no-op, Lambda handles messages)');
  }

  /**
   * Start processing messages
   * Note: For SQS, the Writer Lambda handles processing.
   * This method is a no-op but required by the interface.
   */
  async start(): Promise<void> {
    logger.debug('SQSWriteQueue: start called (no-op, Lambda handles messages)');
  }

  /**
   * Stop processing
   * Note: For SQS, stopping is handled at the Lambda level.
   * This method is a no-op but required by the interface.
   */
  async stop(_timeoutMs?: number): Promise<void> {
    logger.debug('SQSWriteQueue: stop called (no-op, Lambda handles messages)');
  }

  /**
   * Get queue metrics
   * Note: Full metrics are available in CloudWatch for SQS.
   * This returns limited local metrics only.
   */
  getMetrics(): QueueMetrics {
    return {
      depth: 0, // Not available locally - check CloudWatch
      processed: 0, // Not available locally - check CloudWatch
      failed: 0, // Not available locally - check CloudWatch
      avgProcessingTimeMs: 0, // Not available locally - check CloudWatch
      isProcessing: false, // Not applicable for SQS adapter
    };
  }

  /**
   * Check if queue is running
   * Always returns true for SQS since processing is handled by Lambda
   */
  isRunning(): boolean {
    return true;
  }

  /**
   * Get count of messages enqueued through this adapter instance
   */
  getEnqueuedCount(): number {
    return this.enqueuedCount;
  }
}
