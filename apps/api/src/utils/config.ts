/**
 * Configuration object - centralized access to environment variables
 * NEVER access process.env directly in business logic
 */

export const config = {
  // Server
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database
  databaseUrl: process.env.DATABASE_URL || '',

  // Redis
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  // Authentication
  authProvider: process.env.AUTH_PROVIDER || 'local',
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

  // WebSocket
  websocketProvider: process.env.WEBSOCKET_PROVIDER || 'socketio',

  // AWS (for API Gateway WebSocket in serverless mode)
  awsApiGatewayEndpoint: process.env.AWS_APIGATEWAY_ENDPOINT || '',
  dynamoDbConnectionsTable: process.env.DYNAMODB_CONNECTIONS_TABLE || '',

  // AWS Cognito (for production authentication)
  cognitoRegion: process.env.COGNITO_REGION || 'us-east-1',
  cognitoUserPoolId: process.env.COGNITO_USER_POOL_ID || '',
  cognitoClientId: process.env.COGNITO_CLIENT_ID || '',
};
