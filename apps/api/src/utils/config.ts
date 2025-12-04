/**
 * Configuration object - centralized access to environment variables
 * NEVER access process.env directly in business logic
 */

/**
 * Validate SQLite database URL format
 * Accepts: file:./path.db, file:./dev.db, etc.
 */
export function isValidSQLiteUrl(url: string): boolean {
  return url.startsWith('file:');
}

export const config = {
  // Server
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database (SQLite for local development)
  databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',

  // Authentication
  authProvider: process.env.AUTH_PROVIDER || 'cognito',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? (() => {
          throw new Error('JWT_SECRET environment variable is required in production');
        })()
      : 'dev-secret-key-unsafe-for-production'),
  jwtExpiry: process.env.JWT_EXPIRY || '15m',
  refreshTokenExpiry: process.env.REFRESH_TOKEN_EXPIRY || '7d',

  // Cognito Configuration (required when AUTH_PROVIDER=cognito)
  cognitoUserPoolId: process.env.COGNITO_USER_POOL_ID || '',
  cognitoClientId: process.env.COGNITO_CLIENT_ID || '',
  cognitoRegion: process.env.COGNITO_REGION || 'us-east-1',

  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',

  // CORS
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',

  // Rate Limiting
  apiRateLimit: parseInt(process.env.API_RATE_LIMIT || '100', 10),

  // WebSocket (valid values: 'noop' for local dev/testing, 'apigateway' for production)
  websocketProvider: process.env.WEBSOCKET_PROVIDER || 'noop',

  // API Gateway WebSocket (when WEBSOCKET_PROVIDER=apigateway)
  awsApiGatewayEndpoint: process.env.AWS_APIGATEWAY_ENDPOINT || '',
  dynamoDbConnectionsTable: process.env.DYNAMODB_CONNECTIONS_TABLE || '',
};
