/**
 * SST Configuration
 * Story 6.1: Serverless Deployment
 *
 * This configuration defines the serverless infrastructure for
 * the Strap Production Tracker application.
 */

import { SSTConfig } from 'sst';
import { DatabaseStack } from './stacks/Database';
import { ApiStack } from './stacks/Api';
import { WebStack } from './stacks/Web';

export default {
  config(_input) {
    return {
      name: 'strap-tracker',
      region: process.env.AWS_REGION || 'us-east-1',
    };
  },
  stacks(app) {
    // Remove default function permissions for security
    app.setDefaultFunctionProps({
      runtime: 'nodejs20.x',
      architecture: 'arm64', // Better price/performance
      tracing: 'active', // Enable X-Ray tracing
    });

    // Stack deployment order matters - Database first
    app
      .stack(DatabaseStack)
      .stack(ApiStack)
      .stack(WebStack);
  },
} satisfies SSTConfig;
