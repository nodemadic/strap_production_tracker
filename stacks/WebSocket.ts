/**
 * SST WebSocket Stack
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 *
 * Creates:
 * - DynamoDB Connections table with GSIs (byRoom, byUser)
 * - API Gateway WebSocket API with Lambda handlers
 */

import { Duration } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';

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
  COGNITO_USER_POOL_ID: process.env.COGNITO_USER_POOL_ID || '',
  COGNITO_REGION: process.env.COGNITO_REGION || 'us-east-1',
};

// $connect handler - validates JWT and stores connection
api.route('$connect', {
  handler: 'apps/api/src/websocket/handlers/connect.handler',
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
  environment: handlerEnv,
  permissions: [
    {
      actions: ['dynamodb:DeleteItem', 'dynamodb:Query'],
      resources: [
        connectionsTable.arn,
        `${connectionsTable.arn}/index/*`,
      ],
    },
  ],
  link: [connectionsTable],
});

// $default handler - routes messages (joinRoom, leaveRoom)
api.route('$default', {
  handler: 'apps/api/src/websocket/handlers/default.handler',
  environment: handlerEnv,
  permissions: [
    {
      actions: ['dynamodb:UpdateItem', 'dynamodb:GetItem'],
      resources: [connectionsTable.arn],
    },
  ],
  link: [connectionsTable],
});
