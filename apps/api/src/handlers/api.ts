/**
 * Reader Lambda Handler (API)
 *
 * Story 6.1: Serverless Deployment with SQLite on S3
 *
 * Serves the Express API via serverless-http:
 * - GET requests: Execute queries against cached SQLite
 * - POST/PUT/PATCH/DELETE requests: Enqueue to SQS FIFO and return 202 Accepted
 *
 * Features:
 * - Downloads SQLite from S3 on cold start (cached in /tmp)
 * - Returns 202 Accepted for write operations (async processing)
 * - Cold start timing logged to CloudWatch
 */

import type { APIGatewayProxyEvent, APIGatewayProxyEventV2, APIGatewayProxyResult, Context } from 'aws-lambda';
import serverless from 'serverless-http';
import {
  S3Client,
  GetObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import {
  SQSClient,
  SendMessageCommand,
} from '@aws-sdk/client-sqs';
import { createWriteStream, existsSync, statSync } from 'fs';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { v4 as uuidv4 } from 'uuid';
import type { WriteOperation } from './writer';

// Configuration from environment
const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME!;
const S3_DATABASE_KEY = process.env.S3_DATABASE_KEY || 'strap-db.sqlite';
const DATABASE_PATH = '/tmp/strap-db.sqlite';
const WRITE_QUEUE_URL = process.env.WRITE_QUEUE_URL!;

// AWS clients
const s3Client = new S3Client({ region: 'us-east-1' });
const sqsClient = new SQSClient({ region: 'us-east-1' });

// Cold start tracking
let isInitialized = false;
let coldStartTime: number | null = null;

// Database version tracking for cache invalidation
let cachedDbVersion: string | null = null;

/**
 * Download SQLite database from S3 to /tmp
 * Returns the db-version metadata from S3
 */
async function downloadDatabase(): Promise<string | null> {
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
    const dbVersion = response.Metadata?.['db-version'] || null;

    console.log('Database downloaded successfully', {
      duration: `${duration}ms`,
      size: `${(stats.size / 1024 / 1024).toFixed(2)}MB`,
      dbVersion,
    });

    return dbVersion;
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
 * Check if database needs to be re-downloaded based on S3 version metadata
 * Uses HEAD request (fast/cheap) to check version without downloading
 */
async function checkDatabaseVersion(): Promise<boolean> {
  try {
    const response = await s3Client.send(
      new HeadObjectCommand({
        Bucket: S3_BUCKET_NAME,
        Key: S3_DATABASE_KEY,
      })
    );

    const s3Version = response.Metadata?.['db-version'] || null;

    // If versions differ, we need to re-download
    if (s3Version !== cachedDbVersion) {
      console.log('Database version mismatch, re-download needed', {
        cachedVersion: cachedDbVersion,
        s3Version,
      });
      return true;
    }

    return false;
  } catch (error) {
    console.error('Failed to check database version', { error });
    // On error, don't re-download (use cached)
    return false;
  }
}

/**
 * Sync database if a newer version exists in S3
 * Called on each request to ensure reads see latest writes
 */
async function syncDatabaseIfNeeded(): Promise<void> {
  const needsSync = await checkDatabaseVersion();

  if (needsSync) {
    // Disconnect existing Prisma client before re-downloading
    // The serverless handler will create a new connection on next use
    serverlessHandler = null;

    const newVersion = await downloadDatabase();
    cachedDbVersion = newVersion;

    console.log('Database synced to new version', { version: newVersion });
  }
}

/**
 * Initialize the Lambda (cold start)
 */
async function initialize(): Promise<void> {
  if (isInitialized) {
    return;
  }

  coldStartTime = Date.now();

  // Check if database exists in /tmp
  const dbExists = existsSync(DATABASE_PATH);
  if (!dbExists) {
    cachedDbVersion = await downloadDatabase();
  }

  // Set DATABASE_URL for Prisma (must be set before app loads)
  process.env.DATABASE_URL = `file:${DATABASE_PATH}`;

  isInitialized = true;

  const initDuration = Date.now() - coldStartTime;
  console.log('Lambda initialization complete', {
    coldStartDuration: `${initDuration}ms`,
    dbVersion: cachedDbVersion,
  });
}

/**
 * Enqueue a write operation to SQS FIFO
 */
async function enqueueWriteOperation(
  event: APIGatewayProxyEvent | APIGatewayProxyEventV2,
  userId: string
): Promise<{ operationId: string }> {
  const operationId = uuidv4();
  const method = getHttpMethod(event);
  const path = getPath(event);

  // Forward authorization header so Writer Lambda can authenticate
  const authHeader = getHeader(event, 'authorization');
  const headers: Record<string, string> = {};
  if (authHeader) {
    headers['authorization'] = authHeader;
  }

  const operation: WriteOperation = {
    operationId,
    method: method as WriteOperation['method'],
    path: path,
    body: event.body ? JSON.parse(event.body) : null,
    headers,
    userId,
    timestamp: new Date().toISOString(),
    // Determine broadcast room from path (e.g., /api/v1/straps/{uid}/move -> workflow:{workflowId})
    // This will be enhanced based on the operation type
  };

  await sqsClient.send(
    new SendMessageCommand({
      QueueUrl: WRITE_QUEUE_URL,
      MessageBody: JSON.stringify(operation),
      // Single MessageGroupId ensures all writes are serialized
      MessageGroupId: 'writes',
      // Use operationId for deduplication
      MessageDeduplicationId: operationId,
    })
  );

  console.log('Write operation enqueued', {
    operationId,
    method,
    path,
  });

  return { operationId };
}

// Type guard for API Gateway v2 events
function isV2Event(event: APIGatewayProxyEvent | APIGatewayProxyEventV2): event is APIGatewayProxyEventV2 {
  return 'requestContext' in event && 'http' in (event.requestContext as unknown as Record<string, unknown>);
}

/**
 * Get HTTP method from event (supports both v1 and v2 API Gateway)
 */
function getHttpMethod(event: APIGatewayProxyEvent | APIGatewayProxyEventV2): string {
  if (isV2Event(event)) {
    return event.requestContext.http.method;
  }
  return event.httpMethod;
}

/**
 * Get request path from event (supports both v1 and v2 API Gateway)
 */
function getPath(event: APIGatewayProxyEvent | APIGatewayProxyEventV2): string {
  if (isV2Event(event)) {
    return event.requestContext.http.path;
  }
  return event.path;
}

/**
 * Get headers from event (v2 has lowercase-only headers)
 */
function getHeader(event: APIGatewayProxyEvent | APIGatewayProxyEventV2, name: string): string | undefined {
  const lowerName = name.toLowerCase();
  return event.headers[lowerName] || event.headers[name];
}

/**
 * Extract user ID from request
 */
function extractUserId(event: APIGatewayProxyEvent | APIGatewayProxyEventV2): string {
  // Try to get user ID from JWT claims (set by authorizer)
  if (!isV2Event(event)) {
    const claims = event.requestContext.authorizer?.claims;
    if (claims?.sub) {
      return claims.sub as string;
    }
  }

  // Fallback to header (for development/testing)
  const userIdHeader = getHeader(event, 'x-user-id');
  if (userIdHeader) {
    return userIdHeader;
  }

  // Default for unauthenticated requests (dev mode)
  return 'anonymous';
}

/**
 * Check if the request is a write operation that should be enqueued
 * Auth routes should NOT be enqueued - they need synchronous responses
 * Read-only POST endpoints (searches, availability checks, validations) should also pass through
 */
function isWriteOperation(method: string, path: string): boolean {
  // OPTIONS requests are CORS preflight - never enqueue
  if (method.toUpperCase() === 'OPTIONS') {
    return false;
  }

  // Auth routes need synchronous processing (login returns tokens)
  if (path.includes('/auth/')) {
    return false;
  }

  // Health check routes - pass through
  if (path.includes('/health')) {
    return false;
  }

  // Bootstrap routes - need synchronous processing
  if (path.includes('/bootstrap')) {
    return false;
  }

  // Read-only POST endpoints that should NOT be enqueued
  // These are query operations that use POST for complex request bodies
  if (method.toUpperCase() === 'POST') {
    const readOnlyPostPatterns = [
      // Order endpoints - availability checks
      /\/orders\/check-availability$/,

      // Search endpoints (read-only queries with filter bodies)
      /\/search$/,
      /\/search\//,  // e.g., /search/export

      // Export endpoints (read-only data export)
      /\/export$/,

      // Workflow validation and testing (stateless, no writes)
      /\/workflows\/validate$/,           // POST /v1/workflows/validate
      /\/workflows\/[^/]+\/validate$/,    // POST /v1/workflows/:id/validate
      /\/workflows\/[^/]+\/test$/,        // POST /v1/workflows/:id/test
      /\/workflows\/[^/]+\/dry-run$/,     // POST /v1/workflows/:id/dry-run

      // Workflow resource/consumption preview (read-only)
      /\/workflows\/[^/]+\/preview-consumption$/,   // POST /v1/workflows/:id/preview-consumption
      /\/workflows\/[^/]+\/validate-resources$/,    // POST /v1/workflows/:id/validate-resources

      // Compatibility checks (stateless, no writes)
      /\/compatibility\/check$/,
    ];

    for (const pattern of readOnlyPostPatterns) {
      if (pattern.test(path)) {
        return false;
      }
    }
  }

  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
}

// Create serverless handler for Express app (lazy loaded)
let serverlessHandler: ReturnType<typeof serverless> | null = null;

async function getServerlessHandler(): Promise<ReturnType<typeof serverless>> {
  if (serverlessHandler) {
    return serverlessHandler;
  }

  // Dynamic import to ensure environment variables are set first
  // Use default export which is the already-created app instance
  const appModule = await import('../app');
  const app = appModule.default;
  serverlessHandler = serverless(app);
  return serverlessHandler;
}

/**
 * Lambda handler - supports both API Gateway v1 and v2 event formats
 */
export const handler = async (
  event: APIGatewayProxyEvent | APIGatewayProxyEventV2,
  context: Context
): Promise<APIGatewayProxyResult> => {
  const requestStart = Date.now();
  const wasColdStart = !isInitialized;
  const method = getHttpMethod(event);
  const path = getPath(event);

  try {
    // Initialize on cold start
    await initialize();

    // Check if this is a write operation that should be enqueued
    if (isWriteOperation(method, path)) {
      // Enqueue to SQS and return 202 Accepted
      const userId = extractUserId(event);
      const { operationId } = await enqueueWriteOperation(event, userId);

      const duration = Date.now() - requestStart;
      console.log('Write request completed', {
        operationId,
        method,
        path,
        duration: `${duration}ms`,
        coldStart: wasColdStart,
      });

      return {
        statusCode: 202,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Content-Type,Authorization',
        },
        body: JSON.stringify({
          status: 'accepted',
          operationId,
          message: 'Write operation queued for processing',
        }),
      };
    }

    // GET/OPTIONS/auth requests - serve from Express
    // First, check if database needs to be synced (Writer may have updated it)
    await syncDatabaseIfNeeded();

    const expressHandler = await getServerlessHandler();
    const result = await expressHandler(event, context) as APIGatewayProxyResult;

    const duration = Date.now() - requestStart;
    console.log('Request completed', {
      method,
      path,
      statusCode: result.statusCode,
      duration: `${duration}ms`,
      coldStart: wasColdStart,
    });

    return result;
  } catch (error) {
    console.error('Handler error', {
      method,
      path,
      error: error instanceof Error ? error.message : String(error),
    });

    return {
      statusCode: 500,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
      body: JSON.stringify({
        error: 'Internal Server Error',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
    };
  }
};
