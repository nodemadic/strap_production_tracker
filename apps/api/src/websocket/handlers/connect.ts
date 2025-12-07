/**
 * $connect Lambda Handler
 *
 * Story 6.0.4: API Gateway WebSocket Implementation
 *
 * Handles WebSocket connection requests:
 * - Extracts JWT token from query string (?token=xxx)
 * - Validates token using Cognito JWKS (prod) or local JWT (dev)
 * - Stores connection in DynamoDB on success
 * - Returns 401 to reject connection on failure
 */

import type { APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';
import jwksClient, { JwksClient } from 'jwks-rsa';

/**
 * Extended WebSocket event type for $connect route.
 *
 * API Gateway sends queryStringParameters for $connect events,
 * but @types/aws-lambda doesn't include it in APIGatewayProxyWebsocketEventV2.
 * This is the standard pattern for passing auth tokens since WebSocket
 * handshakes don't support custom headers in browsers.
 */
interface WebSocketConnectEvent extends APIGatewayProxyWebsocketEventV2 {
  queryStringParameters?: Record<string, string | undefined>;
}
import jwt, { JwtHeader, SigningKeyCallback } from 'jsonwebtoken';
import { getConnectionManager } from '../connection-manager';
import { logger } from '../../utils/logger';

// Auth configuration from environment
const authProvider = process.env.AUTH_PROVIDER || 'mock';
const jwtSecret = process.env.JWT_SECRET || 'dev-secret-key-unsafe-for-production';

// Cognito configuration from environment
const cognitoRegion = process.env.COGNITO_REGION || 'us-east-1';
const cognitoUserPoolId = process.env.COGNITO_USER_POOL_ID || '';
const issuer = `https://cognito-idp.${cognitoRegion}.amazonaws.com/${cognitoUserPoolId}`;

// JWKS client with caching (reused across Lambda invocations)
let jwksClientInstance: JwksClient | null = null;

function getJwksClient(): JwksClient {
  if (!jwksClientInstance) {
    jwksClientInstance = jwksClient({
      jwksUri: `${issuer}/.well-known/jwks.json`,
      cache: true,
      cacheMaxAge: 600000, // 10 minutes
      rateLimit: true,
      jwksRequestsPerMinute: 10,
    });
  }
  return jwksClientInstance;
}

/**
 * Cognito Access token claims structure
 */
interface CognitoAccessTokenClaims {
  sub: string;
  client_id: string;
  token_use: 'access';
  scope?: string;
  iat: number;
  exp: number;
  iss: string;
}

/**
 * Mock/Local JWT claims structure
 */
interface MockTokenClaims {
  userId: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
}

/**
 * Verify Cognito JWT token using JWKS
 */
async function verifyCognitoToken(token: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const client = getJwksClient();

    jwt.verify(
      token,
      (header: JwtHeader, callback: SigningKeyCallback) => {
        client.getSigningKey(header.kid, (err, key) => {
          if (err) {
            callback(err);
            return;
          }
          const signingKey = key?.getPublicKey();
          callback(null, signingKey);
        });
      },
      {
        issuer,
        algorithms: ['RS256'],
      },
      (err, decoded) => {
        if (err) {
          logger.warn('Cognito token verification failed', { error: err.message });
          reject(new Error('Invalid token'));
          return;
        }

        const claims = decoded as CognitoAccessTokenClaims;

        // Verify token_use is 'access'
        if (claims.token_use !== 'access') {
          logger.warn('Invalid token type', { tokenUse: claims.token_use });
          reject(new Error('Invalid token type'));
          return;
        }

        resolve(claims.sub); // Return Cognito sub as userId
      }
    );
  });
}

/**
 * Verify Mock/Local JWT token using HS256 secret
 */
async function verifyMockToken(token: string): Promise<string> {
  return new Promise((resolve, reject) => {
    jwt.verify(
      token,
      jwtSecret,
      { algorithms: ['HS256'] },
      (err, decoded) => {
        if (err) {
          logger.warn('Mock token verification failed', { error: err.message });
          reject(new Error('Invalid token'));
          return;
        }

        const claims = decoded as MockTokenClaims;
        resolve(claims.userId || claims.email); // Return userId or email as userId
      }
    );
  });
}

/**
 * Verify token based on configured auth provider
 */
async function verifyToken(token: string): Promise<string> {
  if (authProvider === 'cognito') {
    return verifyCognitoToken(token);
  } else {
    // For 'mock', 'local', or any other value - use local JWT verification
    return verifyMockToken(token);
  }
}

/**
 * $connect handler
 */
export const handler = async (
  event: WebSocketConnectEvent
): Promise<{ statusCode: number; body: string }> => {
  const connectionId = event.requestContext.connectionId;

  logger.info('WebSocket $connect request', { connectionId, authProvider });

  // Extract token from query string
  // API Gateway WebSocket $connect does NOT support custom headers
  const token = event.queryStringParameters?.token;

  if (!token) {
    logger.warn('Missing token in WebSocket connection', { connectionId });
    return {
      statusCode: 401,
      body: 'Missing token',
    };
  }

  try {
    // Validate JWT based on auth provider
    const userId = await verifyToken(token);

    // Store connection in DynamoDB
    const connectionManager = getConnectionManager();
    await connectionManager.storeConnection(connectionId, userId);

    logger.info('WebSocket connection established', { connectionId, userId });

    return {
      statusCode: 200,
      body: 'Connected',
    };
  } catch (error) {
    logger.warn('WebSocket connection rejected', {
      connectionId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });

    return {
      statusCode: 401,
      body: 'Unauthorized',
    };
  }
};
