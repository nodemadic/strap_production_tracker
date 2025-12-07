/// <reference path="./.sst/platform/config.d.ts" />

/**
 * SST Configuration for Strap Tracker
 *
 * Story 6.1: Serverless Deployment with SQLite on S3
 *
 * Stacks:
 * - Database: S3 bucket for SQLite persistence
 * - Writer: SQS FIFO queue + Writer Lambda
 * - Api: API Gateway REST + Reader Lambda
 * - WebSocket: API Gateway WebSocket + DynamoDB connections
 * - Web: S3 + CloudFront for React SPA
 */

export default $config({
  app(input) {
    return {
      name: 'strap-tracker',
      removal: input?.stage === 'prod' ? 'retain' : 'remove',
      protect: ['prod'].includes(input?.stage ?? ''),
      home: 'aws',
      providers: {
        aws: {
          region: 'us-east-1',
        },
      },
    };
  },
  async run() {
    // Import stacks
    const { bucket } = await import('./stacks/Database');
    const { connectionsTable, api: wsApi } = await import('./stacks/WebSocket');
    const { queue, dlq, writerFunction } = await import('./stacks/Writer');
    const { api, readerFunction } = await import('./stacks/Api');
    const { site } = await import('./stacks/Web');
    const { alertsTopic, dashboard } = await import('./stacks/Monitoring');

    return {
      // Database
      databaseBucket: bucket.name,
      databaseBucketArn: bucket.arn,

      // WebSocket
      connectionsTable: connectionsTable.name,
      connectionsTableArn: connectionsTable.arn,
      websocketUrl: wsApi.url,

      // Writer
      writeQueueUrl: queue.url,
      writeQueueArn: queue.arn,
      writerDlqUrl: dlq.url,
      writerFunctionName: writerFunction.name,

      // API (REST)
      apiUrl: api.url,
      readerFunctionName: readerFunction.name,

      // Web (CloudFront + S3)
      webUrl: site.url,

      // Monitoring
      alertsTopicArn: alertsTopic.arn,
      dashboardName: dashboard.dashboardName,
    };
  },
});
