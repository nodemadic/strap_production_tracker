/// <reference path="./.sst/platform/config.d.ts" />

/**
 * SST Configuration for Strap Tracker
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 *
 * This configures SST v3 for serverless deployment including:
 * - WebSocket API via API Gateway
 * - DynamoDB Connections table
 * - Lambda handlers for WebSocket routes
 */

export default $config({
  app(input) {
    return {
      name: 'strap-tracker',
      removal: input?.stage === 'production' ? 'retain' : 'remove',
      protect: ['production'].includes(input?.stage ?? ''),
      home: 'aws',
      providers: {
        aws: {
          region: 'us-east-1',
        },
      },
    };
  },
  async run() {
    // Import and run the WebSocket stack
    const { api, connectionsTable } = await import('./stacks/WebSocket');

    return {
      websocketUrl: api.url,
      connectionsTableName: connectionsTable.name,
    };
  },
});
