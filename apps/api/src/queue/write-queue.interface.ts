/**
 * Write Queue Interface
 * Story 6.6.6: Local Write Queue Implementation
 *
 * Defines the contract for write queue implementations.
 * Both LocalWriteQueue and SQSWriteQueue implement this interface.
 */

/**
 * Supported write operations
 */
export type WriteOperation = 'create' | 'update' | 'delete';

/**
 * Message structure for write operations
 */
export interface WriteMessage {
  /** Unique message identifier */
  id: string;
  /** Type of write operation */
  operation: WriteOperation;
  /** Entity type being modified (e.g., 'strap', 'component', 'pcb') */
  entity: string;
  /** Operation payload (create/update data or delete criteria) */
  payload: unknown;
  /** Timestamp when message was created */
  timestamp: Date;
  /** Optional correlation ID for request tracing */
  correlationId?: string;
  /** Number of processing attempts (for retry logic) */
  attempts?: number;
}

/**
 * Result of processing a message
 */
export interface ProcessResult {
  /** Whether processing succeeded */
  success: boolean;
  /** Result data if successful */
  data?: unknown;
  /** Error message if failed */
  error?: string;
}

/**
 * Message handler function type
 */
export type MessageHandler = (message: WriteMessage) => Promise<ProcessResult>;

/**
 * Queue metrics for monitoring
 */
export interface QueueMetrics {
  /** Current number of messages in queue */
  depth: number;
  /** Total messages processed since startup */
  processed: number;
  /** Total failed messages (after all retries) */
  failed: number;
  /** Average processing time in milliseconds */
  avgProcessingTimeMs: number;
  /** Whether queue is currently processing */
  isProcessing: boolean;
}

/**
 * Write Queue Interface
 *
 * Provides a unified API for enqueueing write operations.
 * Implementations handle FIFO ordering and single-consumer processing.
 */
export interface WriteQueue {
  /**
   * Enqueue a write message for processing
   * @param message - The write message to enqueue
   * @returns Promise that resolves when message is enqueued
   */
  enqueue(message: WriteMessage): Promise<void>;

  /**
   * Register a message handler
   * Only one handler can be registered at a time.
   * @param handler - Function to process messages
   */
  onMessage(handler: MessageHandler): void;

  /**
   * Start processing messages from the queue
   * Messages are processed one at a time in FIFO order.
   */
  start(): Promise<void>;

  /**
   * Stop processing and drain the queue gracefully
   * Waits for current message to complete, then stops.
   * @param timeoutMs - Maximum time to wait for graceful shutdown
   */
  stop(timeoutMs?: number): Promise<void>;

  /**
   * Get current queue metrics
   */
  getMetrics(): QueueMetrics;

  /**
   * Check if queue is running
   */
  isRunning(): boolean;
}
