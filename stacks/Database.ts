/**
 * Database Stack
 * Story 6.1: Serverless Deployment
 *
 * Creates an S3 bucket for SQLite database storage with:
 * - Versioning enabled for point-in-time recovery
 * - Lifecycle rules for cost optimization
 * - No public access
 */

import { StackContext, Bucket } from 'sst/constructs';
import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import { BucketEncryption, BlockPublicAccess } from 'aws-cdk-lib/aws-s3';

export function DatabaseStack({ stack }: StackContext) {
  // Create S3 bucket for SQLite database
  const bucket = new Bucket(stack, 'Database', {
    // SST Bucket configuration
    cdk: {
      bucket: {
        // Enable versioning for point-in-time recovery
        versioned: true,

        // Server-side encryption
        encryption: BucketEncryption.S3_MANAGED,

        // Block all public access
        blockPublicAccess: BlockPublicAccess.BLOCK_ALL,

        // Lifecycle rules
        lifecycleRules: [
          {
            // Keep noncurrent versions for 30 days (for recovery)
            noncurrentVersionExpiration: Duration.days(30),
            // Move old versions to cheaper storage after 7 days
            noncurrentVersionTransitions: [
              {
                storageClass: 'INTELLIGENT_TIERING' as any,
                transitionAfter: Duration.days(7),
              },
            ],
          },
        ],

        // For development, allow deletion. In production, use RETAIN
        removalPolicy: stack.stage === 'prod'
          ? RemovalPolicy.RETAIN
          : RemovalPolicy.DESTROY,

        autoDeleteObjects: stack.stage !== 'prod',
      },
    },
  });

  // Stack outputs
  stack.addOutputs({
    BucketName: bucket.bucketName,
    BucketArn: bucket.bucketArn,
  });

  return { bucket };
}
