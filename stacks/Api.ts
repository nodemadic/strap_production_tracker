/**
 * SST API Stack
 *
 * Story 6.5.6: API Stack (Reader Lambda + API Gateway)
 *
 * Creates:
 * - API Gateway REST API (HTTP API v2)
 * - Reader Lambda handler (serves Express via serverless-http)
 * - Routes GET requests directly to Reader Lambda
 * - Routes POST/PUT/PATCH/DELETE to SQS FIFO queue (returns 202 Accepted)
 *
 * Key Features:
 * - GET requests served from cached SQLite in /tmp
 * - Write operations enqueued to SQS FIFO for serialized processing
 * - Auth routes (login) processed synchronously
 * - Prisma query engine bundled for Lambda
 */

import { bucket } from './Database';
import { queue } from './Writer';
import { connectionsTable, api as wsApi } from './WebSocket';

// Determine stage and auth configuration
const isProd = $app.stage === 'prod';

// Reader Lambda - serves GET requests and enqueues writes
export const readerFunction = new sst.aws.Function('Api', {
  handler: 'apps/api/src/handlers/api.handler',
  runtime: 'nodejs20.x',
  timeout: '30 seconds',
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
  environment: {
    NODE_ENV: isProd ? 'production' : 'development',
    DATABASE_URL: 'file:/tmp/strap-db.sqlite',
    S3_BUCKET_NAME: bucket.name,
    S3_DATABASE_KEY: 'strap-db.sqlite',
    WRITE_QUEUE_URL: queue.url,
    WEBSOCKET_PROVIDER: 'api-gateway',
    WEBSOCKET_URL: wsApi.url,
    CONNECTIONS_TABLE: connectionsTable.name,
    AUTH_PROVIDER: isProd ? 'cognito' : 'mock',
    COGNITO_USER_POOL_ID: isProd ? (process.env.COGNITO_USER_POOL_ID || 'us-east-1_8HPD2lyJL') : '',
    COGNITO_CLIENT_ID: isProd ? (process.env.COGNITO_CLIENT_ID || '77j9i1840c42bv2l8sa2gt66pl') : '',
    COGNITO_REGION: 'us-east-1',
    // JWT_SECRET is required by config.ts even though Cognito uses its own JWKS
    // For mock auth in dev, this provides local token signing
    JWT_SECRET: process.env.JWT_SECRET || 'strap-tracker-jwt-secret-change-me-in-production',
    CORS_ORIGIN: '*', // Will be restricted in production via CloudFront
    // Prisma engine path - tells Prisma where to find the query engine
    PRISMA_QUERY_ENGINE_LIBRARY: '/var/task/node_modules/.prisma/client/libquery_engine-rhel-openssl-3.0.x.so.node',
  },
  link: [bucket, queue, connectionsTable],
  permissions: [
    // S3 permissions for database (read/write for auth user sync)
    {
      actions: ['s3:GetObject', 's3:PutObject'],
      resources: [$interpolate`${bucket.arn}/*`],
    },
    // SQS permissions for enqueuing writes
    {
      actions: ['sqs:SendMessage'],
      resources: [queue.arn],
    },
  ],
});

// API Gateway HTTP API (v2)
export const api = new sst.aws.ApiGatewayV2('RestApi', {
  transform: {
    api: {
      // Enable CORS
      corsConfiguration: {
        allowOrigins: ['*'],
        allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowHeaders: ['Content-Type', 'Authorization', 'X-Amz-Date', 'X-Api-Key', 'X-Amz-Security-Token'],
        maxAge: 86400,
      },
    },
  },
});

// Route all requests to Reader Lambda
// The Lambda will handle routing internally via Express
api.route('$default', readerFunction.arn);
