/**
 * Unit Tests for LocalWriteQueue
 * Story 6.6.6: Local Write Queue Implementation
 */

import { LocalWriteQueue } from '../../../src/queue/local-write-queue';
import { WriteMessage, ProcessResult } from '../../../src/queue/write-queue.interface';

// Helper to create test messages
function createMessage(overrides: Partial<WriteMessage> = {}): WriteMessage {
  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    operation: 'create',
    entity: 'strap',
    payload: { test: true },
    timestamp: new Date(),
    ...overrides,
  };
}

// Helper to wait for processing
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('LocalWriteQueue', () => {
  let queue: LocalWriteQueue;

  beforeEach(() => {
    queue = new LocalWriteQueue({
      maxRetries: 3,
      retryDelayMs: 10, // Fast retries for tests
    });
  });

  afterEach(async () => {
    await queue.stop();
  });

  describe('initialization', () => {
    it('should initialize with default options', () => {
      const defaultQueue = new LocalWriteQueue();
      expect(defaultQueue.isRunning()).toBe(false);
      expect(defaultQueue.getMetrics().depth).toBe(0);
    });

    it('should initialize with custom options', () => {
      const customQueue = new LocalWriteQueue({
        maxRetries: 5,
        retryDelayMs: 500,
        maxQueueSize: 100,
      });
      expect(customQueue.isRunning()).toBe(false);
    });
  });

  describe('enqueue', () => {
    it('should enqueue a message', async () => {
      const message = createMessage();
      await queue.enqueue(message);

      expect(queue.getMetrics().depth).toBe(1);
    });

    it('should enqueue multiple messages in FIFO order', async () => {
      const messages = [
        createMessage({ id: 'first' }),
        createMessage({ id: 'second' }),
        createMessage({ id: 'third' }),
      ];

      for (const msg of messages) {
        await queue.enqueue(msg);
      }

      expect(queue.getMetrics().depth).toBe(3);
    });

    it('should throw error when queue is full', async () => {
      const smallQueue = new LocalWriteQueue({ maxQueueSize: 2 });

      await smallQueue.enqueue(createMessage());
      await smallQueue.enqueue(createMessage());

      await expect(smallQueue.enqueue(createMessage())).rejects.toThrow(
        'Queue is full'
      );
    });
  });

  describe('message processing', () => {
    it('should process messages in FIFO order', async () => {
      const processedOrder: string[] = [];
      const handler = async (msg: WriteMessage): Promise<ProcessResult> => {
        processedOrder.push(msg.id);
        return { success: true };
      };

      queue.onMessage(handler);

      await queue.enqueue(createMessage({ id: 'first' }));
      await queue.enqueue(createMessage({ id: 'second' }));
      await queue.enqueue(createMessage({ id: 'third' }));

      await queue.start();
      await delay(100); // Wait for processing

      expect(processedOrder).toEqual(['first', 'second', 'third']);
    });

    it('should process single message at a time', async () => {
      let concurrentCount = 0;
      let maxConcurrent = 0;

      const handler = async (_msg: WriteMessage): Promise<ProcessResult> => {
        concurrentCount++;
        maxConcurrent = Math.max(maxConcurrent, concurrentCount);
        await delay(20);
        concurrentCount--;
        return { success: true };
      };

      queue.onMessage(handler);

      // Enqueue multiple messages
      for (let i = 0; i < 5; i++) {
        await queue.enqueue(createMessage());
      }

      await queue.start();
      await delay(200); // Wait for all processing

      expect(maxConcurrent).toBe(1); // Never more than 1 concurrent
    });

    it('should track metrics correctly', async () => {
      const handler = async (_msg: WriteMessage): Promise<ProcessResult> => {
        return { success: true };
      };

      queue.onMessage(handler);
      await queue.start();

      await queue.enqueue(createMessage());
      await queue.enqueue(createMessage());
      await queue.enqueue(createMessage());

      await delay(100);

      const metrics = queue.getMetrics();
      expect(metrics.processed).toBe(3);
      expect(metrics.failed).toBe(0);
      expect(metrics.depth).toBe(0);
    });
  });

  describe('retry logic', () => {
    it('should retry failed messages up to maxRetries', async () => {
      let attemptCount = 0;

      const handler = async (_msg: WriteMessage): Promise<ProcessResult> => {
        attemptCount++;
        return { success: false, error: 'Test failure' };
      };

      queue.onMessage(handler);
      await queue.start();
      await queue.enqueue(createMessage());

      await delay(200); // Wait for all retries

      expect(attemptCount).toBe(3); // Initial + 2 retries = 3 total
    });

    it('should move message to DLQ after max retries', async () => {
      const handler = async (_msg: WriteMessage): Promise<ProcessResult> => {
        return { success: false, error: 'Permanent failure' };
      };

      queue.onMessage(handler);
      await queue.start();
      await queue.enqueue(createMessage({ id: 'dlq-test' }));

      await delay(200); // Wait for all retries

      const dlq = queue.getDLQ();
      expect(dlq.length).toBe(1);
      expect(dlq[0].id).toBe('dlq-test');
      expect(dlq[0].attempts).toBe(3);

      const metrics = queue.getMetrics();
      expect(metrics.failed).toBe(1);
    });

    it('should succeed on retry after transient failure', async () => {
      let attemptCount = 0;

      const handler = async (_msg: WriteMessage): Promise<ProcessResult> => {
        attemptCount++;
        if (attemptCount < 2) {
          return { success: false, error: 'Transient failure' };
        }
        return { success: true };
      };

      queue.onMessage(handler);
      await queue.start();
      await queue.enqueue(createMessage());

      await delay(150);

      expect(attemptCount).toBe(2);
      expect(queue.getDLQ().length).toBe(0);
      expect(queue.getMetrics().processed).toBe(1);
    });
  });

  describe('exception handling', () => {
    it('should handle handler exceptions as failures', async () => {
      const handler = async (_msg: WriteMessage): Promise<ProcessResult> => {
        throw new Error('Handler crashed');
      };

      queue.onMessage(handler);
      await queue.start();
      await queue.enqueue(createMessage());

      await delay(200);

      expect(queue.getDLQ().length).toBe(1);
      expect(queue.getMetrics().failed).toBe(1);
    });
  });

  describe('start/stop', () => {
    it('should throw error if started without handler', async () => {
      await expect(queue.start()).rejects.toThrow(
        'No message handler registered'
      );
    });

    it('should not start twice', async () => {
      queue.onMessage(async () => ({ success: true }));
      await queue.start();
      await queue.start(); // Should warn but not throw

      expect(queue.isRunning()).toBe(true);
    });

    it('should stop processing gracefully', async () => {
      let processedCount = 0;

      const handler = async (_msg: WriteMessage): Promise<ProcessResult> => {
        processedCount++;
        await delay(50);
        return { success: true };
      };

      queue.onMessage(handler);

      // Enqueue messages before starting
      for (let i = 0; i < 5; i++) {
        await queue.enqueue(createMessage());
      }

      await queue.start();
      await delay(75); // Process 1-2 messages

      await queue.stop(1000);

      expect(queue.isRunning()).toBe(false);
      // Some messages should remain unprocessed
      expect(queue.getMetrics().depth).toBeGreaterThan(0);
    });

    it('should report running state correctly', async () => {
      expect(queue.isRunning()).toBe(false);

      queue.onMessage(async () => ({ success: true }));
      await queue.start();

      expect(queue.isRunning()).toBe(true);

      await queue.stop();

      expect(queue.isRunning()).toBe(false);
    });
  });

  describe('DLQ management', () => {
    it('should clear DLQ', async () => {
      const handler = async (_msg: WriteMessage): Promise<ProcessResult> => {
        return { success: false, error: 'Fail' };
      };

      queue.onMessage(handler);
      await queue.start();
      await queue.enqueue(createMessage());

      await delay(200);

      expect(queue.getDLQ().length).toBe(1);

      queue.clearDLQ();

      expect(queue.getDLQ().length).toBe(0);
    });
  });
});
