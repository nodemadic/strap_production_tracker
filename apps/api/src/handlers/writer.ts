/**
 * Writer Lambda Handler
 *
 * Story 6.5.5: Writer Stack (SQS FIFO + Writer Lambda)
 *
 * Processes write operations from SQS FIFO queue:
 * 1. Download SQLite from S3 on cold start (if not cached)
 * 2. Execute write operation by forwarding to the Express app
 * 3. Upload modified SQLite back to S3
 * 4. Broadcast WebSocket update for real-time sync
 *
 * Note: This handler uses a simplified approach where it re-invokes
 * the Express app with the stored request. This ensures all business
 * logic and validation remains in the main application code.
 */

import type { SQSHandler, SQSEvent, SQSRecord } from 'aws-lambda';
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
} from '@aws-sdk/client-s3';
import { createWriteStream, existsSync, statSync } from 'fs';
import { readFile } from 'fs/promises';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { PrismaClient } from '@prisma/client';
import { ApiGatewayBroadcaster } from '../websocket/api-gateway-broadcaster';
import type { WebSocketBroadcaster } from '../websocket/broadcaster.interface';
import { NoOpBroadcaster } from '../websocket/noop-broadcaster';

// Configuration from environment
const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME!;
const S3_DATABASE_KEY = process.env.S3_DATABASE_KEY || 'strap-db.sqlite';
const DATABASE_PATH = '/tmp/strap-db.sqlite';
const WEBSOCKET_URL = process.env.WEBSOCKET_URL || '';
const CONNECTIONS_TABLE = process.env.CONNECTIONS_TABLE || '';
const WEBSOCKET_PROVIDER = process.env.WEBSOCKET_PROVIDER || 'noop';

// AWS clients
const s3Client = new S3Client({ region: 'us-east-1' });

// Database state (persists across warm invocations)
let prisma: PrismaClient | null = null;
let dbInitialized = false;

// WebSocket broadcaster
let broadcaster: WebSocketBroadcaster | null = null;

/**
 * Write operation message structure
 * Sent by api.ts handler via SQS
 */
export interface WriteOperation {
  /**
   * Unique operation ID for idempotency
   */
  operationId: string;

  /**
   * HTTP method of original request
   */
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';

  /**
   * API path (e.g., '/api/v1/straps')
   */
  path: string;

  /**
   * Request body
   */
  body: unknown;

  /**
   * Request headers
   */
  headers?: Record<string, string>;

  /**
   * User ID who initiated the request
   */
  userId: string;

  /**
   * Timestamp when operation was queued
   */
  timestamp: string;

  /**
   * Room to broadcast update to (optional)
   */
  broadcastRoom?: string;

  /**
   * Event name for WebSocket broadcast (optional)
   */
  broadcastEvent?: string;
}

/**
 * Download SQLite database from S3 to /tmp
 */
async function downloadDatabase(): Promise<void> {
  console.log('Downloading database from S3...', {
    bucket: S3_BUCKET_NAME,
    key: S3_DATABASE_KEY,
  });

  const startTime = Date.now();

  try {
    const response = await s3Client.send(
      new GetObjectCommand({
        Bucket: S3_BUCKET_NAME,
        Key: S3_DATABASE_KEY,
      })
    );

    if (!response.Body) {
      throw new Error('Empty response body from S3');
    }

    // Stream to file
    const writeStream = createWriteStream(DATABASE_PATH);
    await pipeline(response.Body as Readable, writeStream);

    const duration = Date.now() - startTime;
    const stats = statSync(DATABASE_PATH);
    console.log('Database downloaded successfully', {
      duration: `${duration}ms`,
      size: `${(stats.size / 1024 / 1024).toFixed(2)}MB`,
    });
  } catch (error: unknown) {
    const s3Error = error as { name?: string };
    if (s3Error.name === 'NoSuchKey') {
      console.error('Database not found in S3', {
        bucket: S3_BUCKET_NAME,
        key: S3_DATABASE_KEY,
        hint: 'For initial setup, run: ./scripts/bootstrap-s3-database.sh <stage>',
      });
      throw new Error('Database not found in S3. The database must be bootstrapped before deployment.');
    }
    throw error;
  }
}

/**
 * Upload SQLite database back to S3 with version metadata
 * The db-version metadata is used by the Reader Lambda to detect
 * when it needs to re-download the database (cache invalidation)
 */
async function uploadDatabase(): Promise<void> {
  console.log('Uploading database to S3...');

  const startTime = Date.now();
  const dbVersion = Date.now().toString();

  const fileContent = await readFile(DATABASE_PATH);

  await s3Client.send(
    new PutObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: S3_DATABASE_KEY,
      Body: fileContent,
      ContentType: 'application/x-sqlite3',
      Metadata: {
        'db-version': dbVersion,
      },
    })
  );

  const duration = Date.now() - startTime;
  console.log('Database uploaded successfully', {
    duration: `${duration}ms`,
    size: `${(fileContent.length / 1024 / 1024).toFixed(2)}MB`,
    dbVersion,
  });
}

/**
 * Initialize Prisma client with SQLite database
 */
async function initializeDatabase(): Promise<void> {
  if (dbInitialized) {
    return;
  }

  // Check if we need to download the database
  const dbExists = existsSync(DATABASE_PATH);
  if (!dbExists) {
    await downloadDatabase();
  }

  // Set DATABASE_URL for Prisma
  process.env.DATABASE_URL = `file:${DATABASE_PATH}`;

  // Initialize Prisma client
  prisma = new PrismaClient({
    datasources: {
      db: {
        url: `file:${DATABASE_PATH}`,
      },
    },
  });

  await prisma.$connect();
  dbInitialized = true;

  console.log('Prisma client initialized');
}

/**
 * Initialize WebSocket broadcaster
 */
function initializeBroadcaster(): WebSocketBroadcaster {
  if (broadcaster) {
    return broadcaster;
  }

  if (WEBSOCKET_PROVIDER === 'api-gateway' && WEBSOCKET_URL && CONNECTIONS_TABLE) {
    // Convert WebSocket URL to HTTP endpoint for API Gateway Management API
    const httpEndpoint = WEBSOCKET_URL.replace('wss://', 'https://');

    broadcaster = new ApiGatewayBroadcaster({
      endpoint: httpEndpoint,
      tableName: CONNECTIONS_TABLE,
      region: 'us-east-1',
    });
    console.log('ApiGatewayBroadcaster initialized', { endpoint: httpEndpoint });
  } else {
    broadcaster = new NoOpBroadcaster();
    console.log('NoOpBroadcaster initialized (WebSocket broadcasts disabled)');
  }

  return broadcaster;
}

/**
 * Execute a write operation using the Express app
 *
 * This creates a mock request/response and passes it through Express,
 * ensuring all middleware, validation, and business logic is applied.
 */
async function executeWriteOperation(operation: WriteOperation): Promise<unknown> {
  console.log('Processing write operation', {
    operationId: operation.operationId,
    method: operation.method,
    path: operation.path,
    userId: operation.userId,
  });

  // Dynamic import of the Express app
  const { createApp } = await import('../app');
  const app = createApp();

  // Create a promise that resolves when the request completes
  return new Promise((resolve, reject) => {
    // Create mock request with socket for rate limiter
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockReq: any = {
      method: operation.method,
      url: operation.path,
      path: operation.path,
      body: operation.body || {},
      headers: {
        'content-type': 'application/json',
        'x-user-id': operation.userId,
        'x-forwarded-for': '127.0.0.1',
        ...operation.headers,
      },
      query: {},
      params: {},
      get: (header: string) => mockReq.headers[header.toLowerCase()],
      // Mock socket for rate limiter (proxyaddr looks for remoteAddress)
      socket: {
        remoteAddress: '127.0.0.1',
      },
      connection: {
        remoteAddress: '127.0.0.1',
      },
      // Express uses this for req.ip
      ip: '127.0.0.1',
    };

    // Create mock response with full header support for Helmet middleware
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let responseData: any = null;
    let statusCode = 200;
    const responseHeaders: Record<string, string> = {};

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mockRes: any = {
      statusCode: 200,
      status: (code: number) => {
        statusCode = code;
        mockRes.statusCode = code;
        return mockRes;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      json: (data: any) => {
        responseData = data;
        resolve({ statusCode, data: responseData });
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      send: (data: any) => {
        responseData = data;
        resolve({ statusCode, data: responseData });
      },
      end: () => {
        resolve({ statusCode, data: responseData });
      },
      setHeader: (name: string, value: string) => {
        responseHeaders[name.toLowerCase()] = value;
        return mockRes;
      },
      getHeader: (name: string) => {
        return responseHeaders[name.toLowerCase()];
      },
      removeHeader: (name: string) => {
        delete responseHeaders[name.toLowerCase()];
        return mockRes;
      },
      set: (name: string, value: string) => {
        responseHeaders[name.toLowerCase()] = value;
        return mockRes;
      },
      header: (name: string, value: string) => {
        responseHeaders[name.toLowerCase()] = value;
        return mockRes;
      },
      // Required by some middleware
      headersSent: false,
      locals: {},
    };

    // Process through Express
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      app(mockReq, mockRes, (err: any) => {
        if (err) {
          reject(err);
        } else {
          resolve({ statusCode, data: responseData });
        }
      });
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * SQS Lambda Handler
 */
export const handler: SQSHandler = async (event: SQSEvent): Promise<void> => {
  const startTime = Date.now();
  console.log('Writer Lambda invoked', {
    recordCount: event.Records.length,
    coldStart: !dbInitialized,
  });

  // Initialize database and broadcaster
  await initializeDatabase();
  const ws = initializeBroadcaster();

  const errors: Array<{ messageId: string; error: string }> = [];

  // Process each message (should be 1 at a time with batchSize=1)
  for (const record of event.Records) {
    try {
      await processRecord(record, ws);
    } catch (error) {
      console.error('Failed to process record', {
        messageId: record.messageId,
        error: error instanceof Error ? error.message : String(error),
      });
      errors.push({
        messageId: record.messageId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  // Upload database after all writes
  await uploadDatabase();

  const duration = Date.now() - startTime;
  console.log('Writer Lambda completed', {
    duration: `${duration}ms`,
    processed: event.Records.length - errors.length,
    failed: errors.length,
  });

  // Throw if any errors occurred (message will be retried or sent to DLQ)
  if (errors.length > 0) {
    throw new Error(
      `Failed to process ${errors.length} message(s): ${JSON.stringify(errors)}`
    );
  }
};

/**
 * Process a single SQS record
 */
async function processRecord(
  record: SQSRecord,
  ws: WebSocketBroadcaster
): Promise<void> {
  const operation: WriteOperation = JSON.parse(record.body);

  // Execute the write operation
  const result = await executeWriteOperation(operation);

  // Broadcast WebSocket update if configured
  if (operation.broadcastRoom && operation.broadcastEvent) {
    await ws.broadcastToRoom(operation.broadcastRoom, operation.broadcastEvent, result);
    console.log('WebSocket broadcast sent', {
      room: operation.broadcastRoom,
      event: operation.broadcastEvent,
    });
  }
}
