/**
 * SST Writer Stack
 *
 * Story 6.5.5: Writer Stack (SQS FIFO + Writer Lambda)
 *
 * Creates:
 * - SQS FIFO queue for write serialization (single MessageGroupId)
 * - Dead Letter Queue (DLQ) for failed messages
 * - Writer Lambda with reserved concurrency = 1
 */

import { bucket } from './Database';
import { connectionsTable, api as wsApi } from './WebSocket';

// Dead Letter Queue for failed writes
export const dlq = new sst.aws.Queue('WriterDLQ', {
  fifo: true,
  transform: {
    queue: {
      messageRetentionSeconds: 1209600, // 14 days
    },
  },
});

// SQS FIFO Queue for write serialization
export const queue = new sst.aws.Queue('WriteQueue', {
  fifo: true,
  dlq: {
    queue: dlq.arn,
    retry: 3, // Send to DLQ after 3 failed attempts
  },
  transform: {
    queue: {
      // Content-based deduplication disabled - we want all writes processed
      contentBasedDeduplication: false,
      // Visibility timeout should be longer than Lambda timeout
      visibilityTimeoutSeconds: 120,
    },
  },
});

// Determine stage and auth configuration
const isProd = $app.stage === 'prod';

// Writer Lambda - processes write queue
export const writerFunction = new sst.aws.Function('Writer', {
  handler: 'apps/api/src/handlers/writer.handler',
  runtime: 'nodejs20.x',
  timeout: '60 seconds',
  memory: '512 MB',
  // Configure Node.js bundling to externalize problematic modules
  nodejs: {
    esbuild: {
      external: [
        '@aws-sdk/client-sso-oidc',
        '@mapbox/node-pre-gyp',
        'mock-aws-s3',
        'nock',
        'bcrypt',
        'better-sqlite3',
      ],
    },
  },
  // Copy Prisma query engine for Lambda runtime
  // Files must be placed in node_modules/.prisma/client/ for Prisma to find them
  copyFiles: [
    {
      from: 'node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node',
      to: 'node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node',
    },
    {
      from: 'node_modules/.prisma/client/schema.prisma',
      to: 'node_modules/.prisma/client/schema.prisma',
    },
  ],
  // Reserved concurrency = 1 ensures single writer (SQLite requirement)
  transform: {
    function: {
      reservedConcurrentExecutions: 1,
    },
  },
  environment: {
    NODE_ENV: isProd ? 'production' : 'development',
    DATABASE_URL: 'file:/tmp/strap-db.sqlite',
    S3_BUCKET_NAME: bucket.name,
    S3_DATABASE_KEY: 'strap-db.sqlite',
    WEBSOCKET_PROVIDER: 'api-gateway',
    WEBSOCKET_URL: wsApi.url,
    CONNECTIONS_TABLE: connectionsTable.name,
    AUTH_PROVIDER: isProd ? 'cognito' : 'mock',
    COGNITO_USER_POOL_ID: isProd ? (process.env.COGNITO_USER_POOL_ID || 'us-east-1_8HPD2lyJL') : '',
    COGNITO_CLIENT_ID: isProd ? (process.env.COGNITO_CLIENT_ID || '77j9i1840c42bv2l8sa2gt66pl') : '',
    COGNITO_REGION: 'us-east-1',
    // JWT_SECRET must match Api Lambda for token verification
    JWT_SECRET: process.env.JWT_SECRET || 'strap-tracker-jwt-secret-change-me-in-production',
    // Prisma engine path - tells Prisma where to find the query engine
    PRISMA_QUERY_ENGINE_LIBRARY: '/var/task/node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node',
  },
  link: [bucket, connectionsTable],
  permissions: [
    // S3 permissions for database
    {
      actions: ['s3:GetObject', 's3:PutObject'],
      resources: [$interpolate`${bucket.arn}/*`],
    },
    // DynamoDB permissions for WebSocket broadcasting
    {
      actions: ['dynamodb:Query'],
      resources: [
        connectionsTable.arn,
        $interpolate`${connectionsTable.arn}/index/*`,
      ],
    },
    // API Gateway permissions for WebSocket broadcasting
    {
      actions: ['execute-api:ManageConnections'],
      resources: [$interpolate`${wsApi.nodes.api.executionArn}/*`],
    },
    // SQS permissions for receiving messages from queue
    {
      actions: [
        'sqs:ReceiveMessage',
        'sqs:DeleteMessage',
        'sqs:GetQueueAttributes',
      ],
      resources: [queue.arn],
    },
  ],
});

// Subscribe Writer Lambda to the queue
queue.subscribe(writerFunction.arn, {
  transform: {
    eventSourceMapping: {
      batchSize: 1, // Process one message at a time for SQLite safety
    },
  },
});
