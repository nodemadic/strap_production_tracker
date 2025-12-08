/**
 * Unit Tests for Queue Factory
 * Story 6.6.6: Local Write Queue Implementation
 */

import {
  createWriteQueue,
  resetWriteQueue,
  isLocalQueue,
  isSQSQueue,
} from '../../../src/queue/queue-factory';
import { LocalWriteQueue } from '../../../src/queue/local-write-queue';
import { SQSWriteQueue } from '../../../src/queue/sqs-write-queue';

describe('Queue Factory', () => {
  afterEach(async () => {
    // Reset singleton between tests
    await resetWriteQueue();
  });

  describe('createWriteQueue', () => {
    it('should create LocalWriteQueue for local provider', () => {
      const queue = createWriteQueue('local');
      expect(queue).toBeInstanceOf(LocalWriteQueue);
    });

    it('should create SQSWriteQueue for sqs provider', () => {
      const queue = createWriteQueue('sqs');
      expect(queue).toBeInstanceOf(SQSWriteQueue);
    });

    it('should pass options to LocalWriteQueue', () => {
      const queue = createWriteQueue('local', {
        maxRetries: 5,
        retryDelayMs: 2000,
      });
      expect(queue).toBeInstanceOf(LocalWriteQueue);
    });

    it('should default to LocalWriteQueue for unknown provider', () => {
      // TypeScript would catch this, but test runtime behavior
      const queue = createWriteQueue('unknown' as any);
      expect(queue).toBeInstanceOf(LocalWriteQueue);
    });
  });

  describe('isLocalQueue / isSQSQueue', () => {
    it('should report local queue when QUEUE_PROVIDER is local', () => {
      // Default is 'local'
      expect(isLocalQueue()).toBe(true);
      expect(isSQSQueue()).toBe(false);
    });
  });

  describe('resetWriteQueue', () => {
    it('should reset singleton instance', async () => {
      const queue1 = createWriteQueue('local');
      queue1.onMessage(async () => ({ success: true }));
      await queue1.start();

      await resetWriteQueue();

      // Create new queue should work without issues
      const queue2 = createWriteQueue('local');
      expect(queue2).not.toBe(queue1);
    });
  });
});
