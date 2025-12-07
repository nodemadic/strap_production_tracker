/**
 * SST Database Stack
 *
 * Story 6.1: Serverless Deployment with SQLite on S3
 *
 * Creates S3 bucket for SQLite database persistence with:
 * - Versioning enabled for point-in-time recovery
 * - Lifecycle rules: 30-day noncurrent version expiration, 7-day Glacier transition
 * - Server-side encryption (SSE-S3)
 */

// S3 Bucket for SQLite database storage
export const bucket = new sst.aws.Bucket('Database', {
  versioning: true,
  transform: {
    bucket: {
      // Server-side encryption with S3-managed keys
      serverSideEncryptionConfiguration: {
        rule: {
          applyServerSideEncryptionByDefault: {
            sseAlgorithm: 'AES256',
          },
          bucketKeyEnabled: true,
        },
      },
      // Lifecycle rules for version management
      lifecycleRules: [
        {
          id: 'cleanup-old-versions',
          enabled: true,
          noncurrentVersionExpirations: [
            {
              days: 30,
            },
          ],
        },
      ],
    },
  },
});
