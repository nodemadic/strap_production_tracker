/**
 * API Stack
 * Story 6.1: Serverless Deployment
 *
 * Creates:
 * - Lambda function with Express handler
 * - API Gateway for HTTP routing
 * - S3 permissions for database access
 * - Environment variables from SSM
 */

import { StackContext, Api, use, Config } from 'sst/constructs';
import { DatabaseStack } from './Database';

export function ApiStack({ stack }: StackContext) {
  const { bucket } = use(DatabaseStack);

  // Create secrets from SSM Parameter Store
  const JWT_SECRET = new Config.Secret(stack, 'JWT_SECRET');

  // Create API with Lambda backend
  const api = new Api(stack, 'Api', {
    defaults: {
      function: {
        // Lambda configuration
        timeout: '30 seconds',
        memorySize: 1024, // More memory = faster cold starts
        architecture: 'arm64',

        // Environment variables
        environment: {
          NODE_ENV: stack.stage === 'prod' ? 'production' : 'development',
          SQLITE_S3_BUCKET: bucket.bucketName,
          SQLITE_S3_KEY: 'strap-tracker.sqlite',
          SQLITE_LOCAL_PATH: '/tmp/strap-tracker.sqlite',
          ENABLE_S3_SYNC: 'true',
          SQLITE_SYNC_INTERVAL: '5000',
          // Database URL will be set dynamically in lambda.ts
          SQLITE_DATABASE_URL: 'file:/tmp/strap-tracker.sqlite',
        },

        // Bind secrets
        bind: [JWT_SECRET],

        // Node.js bundling options
        nodejs: {
          install: ['better-sqlite3'],
          esbuild: {
            external: ['better-sqlite3'],
          },
        },
      },
    },

    // CORS configuration
    cors: {
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
      allowOrigins: stack.stage === 'prod'
        ? ['https://strap-tracker.example.com'] // Update with actual domain
        : ['http://localhost:3000', 'http://localhost:5173'],
    },

    // Route all requests to Lambda handler
    routes: {
      // Catch-all route
      'ANY /{proxy+}': {
        function: {
          handler: 'apps/api/src/lambda.handler',
          // Increase timeout for complex operations
          timeout: '30 seconds',
        },
      },
      // Root route
      'ANY /': {
        function: {
          handler: 'apps/api/src/lambda.handler',
        },
      },
    },
  });

  // Grant Lambda access to S3 bucket
  api.attachPermissions([bucket]);

  // Stack outputs
  stack.addOutputs({
    ApiEndpoint: api.url,
    ApiId: api.id,
  });

  return { api };
}
