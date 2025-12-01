/**
 * Web Stack
 * Story 6.1: Serverless Deployment
 *
 * Creates:
 * - S3 bucket for static site hosting
 * - CloudFront distribution for CDN and HTTPS
 * - Environment variable injection for API URL
 */

import { StackContext, StaticSite, use } from 'sst/constructs';
import { ApiStack } from './Api';

export function WebStack({ stack }: StackContext) {
  const { api } = use(ApiStack);

  // Create static site for React frontend
  const site = new StaticSite(stack, 'Web', {
    // Path to frontend app
    path: 'apps/web',

    // Build configuration
    buildCommand: 'npm run build',
    buildOutput: 'dist',

    // Environment variables available during build
    environment: {
      VITE_API_URL: api.url,
      VITE_APP_NAME: 'Strap Production Tracker',
      VITE_APP_VERSION: process.env.npm_package_version || '1.0.0',
    },

    // CloudFront customization (optional)
    cdk: {
      distribution: {
        comment: `Strap Tracker Web - ${stack.stage}`,
      },
    },

    // Custom domain (optional - configure in production)
    // customDomain: stack.stage === 'prod' ? {
    //   domainName: 'strap-tracker.example.com',
    //   domainAlias: 'www.strap-tracker.example.com',
    // } : undefined,
  });

  // Stack outputs
  stack.addOutputs({
    WebUrl: site.url || 'http://localhost:5173',
    WebDistributionId: site.cdk?.distribution?.distributionId || 'N/A',
  });

  return { site };
}
