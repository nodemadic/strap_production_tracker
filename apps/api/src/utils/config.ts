/**
 * Configuration object - centralized access to environment variables
 * NEVER access process.env directly in business logic
 *
 * Story 6.6.6: Added queue and storage provider configuration
 * Story 6.6.14: Added environment validation for AWS deployments
 *
 * Environment Parity:
 * - Local: local providers (in-memory queue, filesystem, ws library)
 * - AWS Dev: AWS providers with mock auth
 * - AWS Prod: AWS providers with Cognito auth
 */

export const config = {
  // Server
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database (SQLite for all environments)
  // Local: file:./data/strap-db.sqlite
  // Lambda: file:/tmp/strap-db.sqlite
  databaseUrl: process.env.DATABASE_URL || 'file:./data/strap-db.sqlite',

  // Authentication
  // 'mock' for local/dev (validates against DB, local JWT signing)
  // 'cognito' for prod (AWS Cognito JWKS validation)
  authProvider: (process.env.AUTH_PROVIDER || 'mock') as 'mock' | 'cognito',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? (() => {
          throw new Error('JWT_SECRET environment variable is required in production');
        })()
      : 'dev-secret-key-unsafe-for-production'),
  jwtExpiry: process.env.JWT_EXPIRY || '15m',
  refreshTokenExpiry: process.env.REFRESH_TOKEN_EXPIRY || '7d',

  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',

  // CORS
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',

  // Rate Limiting
  apiRateLimit: parseInt(process.env.API_RATE_LIMIT || '100', 10),

  // Queue Provider Configuration
  // 'local' for development (in-memory FIFO), 'sqs' for AWS
  queueProvider: (process.env.QUEUE_PROVIDER || 'local') as 'local' | 'sqs',
  writeQueueUrl: process.env.WRITE_QUEUE_URL || '',

  // Storage Provider Configuration
  // 'local' for development (filesystem), 's3' for AWS
  storageProvider: (process.env.STORAGE_PROVIDER || 'local') as 'local' | 's3',
  s3BucketName: process.env.S3_BUCKET_NAME || '',
  s3DatabaseKey: process.env.S3_DATABASE_KEY || 'strap-db.sqlite',

  // WebSocket Provider Configuration
  // 'local' for development (ws library), 'apigateway' for AWS, 'noop' for testing
  websocketProvider: (process.env.WEBSOCKET_PROVIDER || 'local') as 'local' | 'apigateway' | 'noop',
  websocketUrl: process.env.WEBSOCKET_URL || '',

  // Connection Store Configuration
  // 'local' for development (in-memory), 'dynamodb' for AWS
  connectionsStore: (process.env.CONNECTIONS_STORE || 'local') as 'local' | 'dynamodb',
  connectionsTable: process.env.CONNECTIONS_TABLE || process.env.DYNAMODB_CONNECTIONS_TABLE || '',

  // AWS Region (used for all AWS services)
  awsRegion: process.env.AWS_REGION || 'us-east-1',

  // AWS API Gateway WebSocket (for serverless mode) - deprecated, use websocketUrl
  awsApiGatewayEndpoint: process.env.AWS_APIGATEWAY_ENDPOINT || process.env.WEBSOCKET_URL || '',
  dynamoDbConnectionsTable: process.env.DYNAMODB_CONNECTIONS_TABLE || process.env.CONNECTIONS_TABLE || '',

  // AWS Cognito (for production authentication)
  cognitoRegion: process.env.COGNITO_REGION || process.env.AWS_REGION || 'us-east-1',
  cognitoUserPoolId: process.env.COGNITO_USER_POOL_ID || '',
  cognitoClientId: process.env.COGNITO_CLIENT_ID || '',
};

/**
 * Validate configuration for the current environment
 * Throws clear errors if required variables are missing
 */
export function validateConfig(): void {
  const errors: string[] = [];

  // Database URL is always required
  if (!config.databaseUrl) {
    errors.push('DATABASE_URL is required');
  }

  // AWS provider validations
  if (config.queueProvider === 'sqs' && !config.writeQueueUrl) {
    errors.push('WRITE_QUEUE_URL is required when QUEUE_PROVIDER=sqs');
  }

  if (config.storageProvider === 's3' && !config.s3BucketName) {
    errors.push('S3_BUCKET_NAME is required when STORAGE_PROVIDER=s3');
  }

  if (config.websocketProvider === 'apigateway' && !config.websocketUrl && !config.awsApiGatewayEndpoint) {
    errors.push('WEBSOCKET_URL is required when WEBSOCKET_PROVIDER=apigateway');
  }

  if (config.connectionsStore === 'dynamodb' && !config.connectionsTable) {
    errors.push('CONNECTIONS_TABLE is required when CONNECTIONS_STORE=dynamodb');
  }

  // Cognito auth validations
  if (config.authProvider === 'cognito') {
    if (!config.cognitoUserPoolId) {
      errors.push('COGNITO_USER_POOL_ID is required when AUTH_PROVIDER=cognito');
    }
    if (!config.cognitoClientId) {
      errors.push('COGNITO_CLIENT_ID is required when AUTH_PROVIDER=cognito');
    }
  }

  // Throw all errors at once for easier debugging
  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n  - ${errors.join('\n  - ')}`);
  }
}

/**
 * Get a summary of the current configuration (for logging/debugging)
 * Excludes sensitive values
 */
export function getConfigSummary(): Record<string, string> {
  return {
    nodeEnv: config.nodeEnv,
    authProvider: config.authProvider,
    queueProvider: config.queueProvider,
    storageProvider: config.storageProvider,
    websocketProvider: config.websocketProvider,
    connectionsStore: config.connectionsStore,
    databaseUrl: config.databaseUrl.replace(/^file:/, 'file:[path]'),
  };
}
