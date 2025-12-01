/**
 * SQLite-S3 Sync Module
 * Story 6.1: Serverless Deployment
 *
 * Manages SQLite database persistence to S3 for serverless deployments.
 * This module handles:
 * - Downloading the database from S3 on Lambda cold start
 * - Uploading the database to S3 after write operations
 * - Graceful shutdown sync on Lambda freeze
 *
 * Usage:
 * - Call getDatabase() before any Prisma operations in Lambda handler
 * - Call syncToS3() after write operations or on SIGTERM
 * - Call maybeSyncToS3() for conditional sync based on time interval
 */

import { S3Client, GetObjectCommand, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';

// Configuration from environment variables
const S3_BUCKET = process.env.SQLITE_S3_BUCKET || '';
const S3_KEY = process.env.SQLITE_S3_KEY || 'strap-tracker.sqlite';
const LOCAL_PATH = process.env.SQLITE_LOCAL_PATH || '/tmp/strap-tracker.sqlite';
const SYNC_INTERVAL_MS = parseInt(process.env.SQLITE_SYNC_INTERVAL || '5000', 10);

// Module state
let s3Client: S3Client | null = null;
let lastSyncTime = 0;
let isDirty = false;
let isInitialized = false;

/**
 * Get or create S3 client singleton
 */
function getS3Client(): S3Client {
  if (!s3Client) {
    s3Client = new S3Client({
      region: process.env.AWS_REGION || 'us-east-1',
    });
  }
  return s3Client;
}

/**
 * Check if S3 sync is enabled
 * Returns false in development mode or when bucket is not configured
 */
export function isS3SyncEnabled(): boolean {
  const isEnabled = process.env.ENABLE_S3_SYNC === 'true';
  const hasBucket = !!S3_BUCKET;
  return isEnabled && hasBucket;
}

/**
 * Download database from S3 on cold start
 * Creates an empty database if none exists in S3
 *
 * @returns Path to the local database file
 */
export async function initializeDatabase(): Promise<string> {
  if (isInitialized) {
    logger.debug('Database already initialized, returning local path');
    return LOCAL_PATH;
  }

  // In development or when S3 is not configured, use local file
  if (!isS3SyncEnabled()) {
    logger.info('S3 sync disabled, using local database');
    isInitialized = true;
    return LOCAL_PATH;
  }

  logger.info('Initializing database from S3', { bucket: S3_BUCKET, key: S3_KEY });

  const s3 = getS3Client();

  try {
    // Check if database exists in S3
    try {
      await s3.send(new HeadObjectCommand({
        Bucket: S3_BUCKET,
        Key: S3_KEY,
      }));
    } catch (err: any) {
      if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
        logger.info('No database found in S3, will create new on first sync');
        isInitialized = true;
        return LOCAL_PATH;
      }
      throw err;
    }

    // Download database from S3
    const response = await s3.send(new GetObjectCommand({
      Bucket: S3_BUCKET,
      Key: S3_KEY,
    }));

    if (response.Body) {
      // Ensure directory exists
      const dir = path.dirname(LOCAL_PATH);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      // Stream body to file
      const chunks: Buffer[] = [];
      for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
        chunks.push(Buffer.from(chunk));
      }
      fs.writeFileSync(LOCAL_PATH, Buffer.concat(chunks));

      logger.info('Database downloaded from S3', {
        size: fs.statSync(LOCAL_PATH).size,
        path: LOCAL_PATH,
      });
    }
  } catch (err: any) {
    logger.error('Failed to download database from S3', { error: err.message });
    throw err;
  }

  isInitialized = true;
  lastSyncTime = Date.now();
  return LOCAL_PATH;
}

/**
 * Upload current database to S3
 * Should be called after write operations or on shutdown
 */
export async function syncToS3(): Promise<void> {
  if (!isS3SyncEnabled()) {
    logger.debug('S3 sync disabled, skipping upload');
    return;
  }

  // Check if local database exists
  if (!fs.existsSync(LOCAL_PATH)) {
    logger.warn('Local database does not exist, skipping sync');
    return;
  }

  logger.info('Syncing database to S3', { bucket: S3_BUCKET, key: S3_KEY });

  const s3 = getS3Client();
  const data = fs.readFileSync(LOCAL_PATH);

  try {
    await s3.send(new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: S3_KEY,
      Body: data,
      ContentType: 'application/x-sqlite3',
      Metadata: {
        'last-sync': new Date().toISOString(),
        'sync-source': process.env.AWS_LAMBDA_FUNCTION_NAME || 'local',
      },
    }));

    lastSyncTime = Date.now();
    isDirty = false;

    logger.info('Database synced to S3', { size: data.length });
  } catch (err: any) {
    logger.error('Failed to sync database to S3', { error: err.message });
    throw err;
  }
}

/**
 * Conditionally sync to S3 based on time interval
 * Call this after write operations for periodic sync
 */
export async function maybeSyncToS3(): Promise<void> {
  if (!isDirty) {
    return;
  }

  const timeSinceLastSync = Date.now() - lastSyncTime;
  if (timeSinceLastSync >= SYNC_INTERVAL_MS) {
    await syncToS3();
  }
}

/**
 * Mark database as dirty (has pending changes)
 * Call this after any write operation
 */
export function markDirty(): void {
  isDirty = true;
}

/**
 * Check if database has unsynchronized changes
 */
export function hasPendingChanges(): boolean {
  return isDirty;
}

/**
 * Get time since last sync in milliseconds
 */
export function getTimeSinceLastSync(): number {
  return Date.now() - lastSyncTime;
}

/**
 * Get the local database path
 * Useful for Prisma configuration
 */
export function getDatabasePath(): string {
  return LOCAL_PATH;
}

/**
 * Get the database URL for Prisma (SQLite format)
 */
export function getDatabaseUrl(): string {
  return `file:${LOCAL_PATH}`;
}

/**
 * Reset module state (for testing)
 */
export function resetState(): void {
  isInitialized = false;
  isDirty = false;
  lastSyncTime = 0;
}
