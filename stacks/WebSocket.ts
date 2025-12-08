/**
 * SST WebSocket Stack
 *
 * Story 6.5.4: WebSocket Stack (API Gateway + DynamoDB)
 *
 * Creates:
 * - DynamoDB Connections table with GSIs (byRoom, byUser)
 * - API Gateway WebSocket API with Lambda handlers
 */

// Determine stage and auth configuration
const isProd = $app.stage === 'prod';

// DynamoDB Connections Table
// Design: One room per connection (roomId stored as attribute on connection record)
export const connectionsTable = new sst.aws.Dynamo('Connections', {
  fields: {
    connectionId: 'string',
    roomId: 'string',
    userId: 'string',
  },
  primaryIndex: { hashKey: 'connectionId' },
  globalIndexes: {
    // Query all connections in a room for broadcasting
    byRoom: { hashKey: 'roomId', rangeKey: 'connectionId' },
    // Query all connections for a user (for user-targeted messages)
    byUser: { hashKey: 'userId', rangeKey: 'connectionId' },
  },
  ttl: 'ttl',
});

// WebSocket API with Lambda handlers
export const api = new sst.aws.ApiGatewayWebSocket('WebSocketApi', {
  transform: {
    api: {
      routeSelectionExpression: '$request.body.action',
    },
  },
});

// Environment variables for all handlers
const handlerEnv = {
  CONNECTIONS_TABLE: connectionsTable.name,
  AUTH_PROVIDER: isProd ? 'cognito' : 'mock',
  COGNITO_USER_POOL_ID: isProd ? (process.env.COGNITO_USER_POOL_ID || 'us-east-1_8HPD2lyJL') : '',
  COGNITO_REGION: 'us-east-1',
  // JWT_SECRET for mock auth provider - MUST match Api.ts value
  JWT_SECRET: process.env.JWT_SECRET || 'strap-tracker-jwt-secret-change-me-in-production',
};

// Common nodejs bundling configuration for WebSocket handlers
const nodejsConfig = {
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
};

// $connect handler - validates JWT and stores connection
api.route('$connect', {
  handler: 'apps/api/src/websocket/handlers/connect.handler',
  runtime: 'nodejs20.x',
  nodejs: nodejsConfig,
  environment: handlerEnv,
  permissions: [
    {
      actions: ['dynamodb:PutItem'],
      resources: [connectionsTable.arn],
    },
  ],
  link: [connectionsTable],
});

// $disconnect handler - cleans up connection
api.route('$disconnect', {
  handler: 'apps/api/src/websocket/handlers/disconnect.handler',
  runtime: 'nodejs20.x',
  nodejs: nodejsConfig,
  environment: handlerEnv,
  permissions: [
    {
      actions: ['dynamodb:DeleteItem', 'dynamodb:Query'],
      resources: [
        connectionsTable.arn,
        $interpolate`${connectionsTable.arn}/index/*`,
      ],
    },
  ],
  link: [connectionsTable],
});

// $default handler - routes messages (joinRoom, leaveRoom)
api.route('$default', {
  handler: 'apps/api/src/websocket/handlers/default.handler',
  runtime: 'nodejs20.x',
  nodejs: nodejsConfig,
  environment: handlerEnv,
  permissions: [
    {
      actions: ['dynamodb:UpdateItem', 'dynamodb:GetItem'],
      resources: [connectionsTable.arn],
    },
  ],
  link: [connectionsTable],
});
