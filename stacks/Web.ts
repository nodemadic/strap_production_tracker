/**
 * SST Web Stack
 *
 * Story 6.5.7: Web Stack (CloudFront + S3)
 *
 * Creates:
 * - S3 bucket for React SPA static files
 * - CloudFront distribution with HTTPS
 * - Automatic cache invalidation on deployment
 * - Environment variable injection for API/WebSocket URLs
 */

import { api as restApi } from './Api';
import { api as wsApi } from './WebSocket';

// Static site for React frontend
export const site = new sst.aws.StaticSite('Web', {
  path: 'apps/web',
  build: {
    command: 'pnpm build',
    output: 'dist',
  },
  environment: {
    // API URL - points to API Gateway REST API
    // Note: restApi.url already includes trailing slash
    VITE_API_URL: $interpolate`${restApi.url}/api/v1`,
    // WebSocket URL - points to API Gateway WebSocket API
    VITE_WS_URL: wsApi.url,
    // WebSocket provider - use API Gateway for serverless
    VITE_WS_PROVIDER: 'apigateway',
    // Environment indicator
    VITE_ENV: $app.stage === 'prod' ? 'production' : 'development',
  },
  // CloudFront configuration for optimal SPA delivery
  transform: {
    cdn: (args) => {
      // Enable HTTPS only
      args.viewerProtocolPolicy = 'redirect-to-https';

      // Cache settings for SPA
      args.defaultCacheBehavior = {
        ...args.defaultCacheBehavior,
        viewerProtocolPolicy: 'redirect-to-https',
        compress: true,
        allowedMethods: ['GET', 'HEAD', 'OPTIONS'],
        cachedMethods: ['GET', 'HEAD'],
        // Cache static assets aggressively
        minTtl: 0,
        defaultTtl: 86400, // 1 day
        maxTtl: 31536000, // 1 year
      };
    },
  },
});
