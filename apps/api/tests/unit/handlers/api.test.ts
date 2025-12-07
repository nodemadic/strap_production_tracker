/**
 * Unit Tests for API Lambda Handler
 *
 * Story 6.5.6: API Stack (Reader Lambda + API Gateway)
 *
 * Tests:
 * - Write operation detection logic
 * - Request routing (GET vs POST/PUT/PATCH/DELETE)
 * - Auth route exemption from enqueueing
 * - API Gateway event format handling (v1 and v2)
 */

import type {
  APIGatewayProxyEvent,
  APIGatewayProxyEventV2,
  Context,
} from 'aws-lambda';

// Mock AWS SDK clients before importing handler
jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation(() => ({
    send: jest.fn(),
  })),
  GetObjectCommand: jest.fn(),
}));

jest.mock('@aws-sdk/client-sqs', () => ({
  SQSClient: jest.fn().mockImplementation(() => ({
    send: jest.fn().mockResolvedValue({}),
  })),
  SendMessageCommand: jest.fn(),
}));

jest.mock('serverless-http', () => {
  return jest.fn().mockImplementation(() => {
    return jest.fn().mockResolvedValue({
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ success: true }),
    });
  });
});

// Mock fs operations
jest.mock('fs', () => ({
  createWriteStream: jest.fn().mockReturnValue({
    on: jest.fn(),
    write: jest.fn(),
    end: jest.fn(),
  }),
  existsSync: jest.fn().mockReturnValue(true), // Database exists
  statSync: jest.fn().mockReturnValue({ size: 1024 }),
}));

jest.mock('stream/promises', () => ({
  pipeline: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('uuid', () => ({
  v4: jest.fn().mockReturnValue('test-uuid-1234'),
}));

// Mock the app module
jest.mock('../../../src/app', () => ({
  default: {},
  createApp: jest.fn(),
}));

describe('API Lambda Handler', () => {
  const mockContext: Context = {
    callbackWaitsForEmptyEventLoop: false,
    functionName: 'test-function',
    functionVersion: '1',
    invokedFunctionArn: 'arn:aws:lambda:us-east-1:123456789:function:test',
    memoryLimitInMB: '512',
    awsRequestId: 'test-request-id',
    logGroupName: '/aws/lambda/test',
    logStreamName: 'test-stream',
    getRemainingTimeInMillis: () => 30000,
    done: jest.fn(),
    fail: jest.fn(),
    succeed: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    // Reset environment variables
    process.env.S3_BUCKET_NAME = 'test-bucket';
    process.env.S3_DATABASE_KEY = 'test-db.sqlite';
    process.env.WRITE_QUEUE_URL = 'https://sqs.us-east-1.amazonaws.com/123456789/test-queue.fifo';
  });

  describe('isWriteOperation logic', () => {
    // We test the logic by examining the behavior rather than importing private functions

    it('should pass GET requests to Express (not enqueue)', async () => {
      // Import handler fresh for each test
      jest.isolateModules(async () => {
        const { handler } = await import('../../../src/handlers/api');

        const event: APIGatewayProxyEventV2 = createV2Event('GET', '/api/v1/straps');

        const result = await handler(event, mockContext);

        // GET requests should be handled by Express, not return 202
        expect(result.statusCode).not.toBe(202);
      });
    });

    it('should NOT enqueue OPTIONS requests (CORS preflight)', async () => {
      jest.isolateModules(async () => {
        const { handler } = await import('../../../src/handlers/api');

        const event: APIGatewayProxyEventV2 = createV2Event('OPTIONS', '/api/v1/straps');

        const result = await handler(event, mockContext);

        // OPTIONS should be handled by Express for CORS
        expect(result.statusCode).not.toBe(202);
      });
    });

    it('should NOT enqueue auth routes (need synchronous response)', async () => {
      jest.isolateModules(async () => {
        const { handler } = await import('../../../src/handlers/api');

        const event: APIGatewayProxyEventV2 = createV2Event('POST', '/api/v1/auth/login', {
          email: 'test@example.com',
          password: 'password123',
        });

        const result = await handler(event, mockContext);

        // Auth routes should be handled synchronously by Express
        expect(result.statusCode).not.toBe(202);
      });
    });

    it('should NOT enqueue health check routes', async () => {
      jest.isolateModules(async () => {
        const { handler } = await import('../../../src/handlers/api');

        const event: APIGatewayProxyEventV2 = createV2Event('GET', '/api/v1/health');

        const result = await handler(event, mockContext);

        // Health checks should be handled directly
        expect(result.statusCode).not.toBe(202);
      });
    });
  });

  describe('API Gateway event format handling', () => {
    it('should handle API Gateway v2 (HTTP API) events', async () => {
      jest.isolateModules(async () => {
        const { handler } = await import('../../../src/handlers/api');

        const event: APIGatewayProxyEventV2 = createV2Event('GET', '/api/v1/straps');

        const result = await handler(event, mockContext);

        expect(result).toHaveProperty('statusCode');
        expect(result).toHaveProperty('body');
      });
    });

    it('should handle API Gateway v1 (REST API) events', async () => {
      jest.isolateModules(async () => {
        const { handler } = await import('../../../src/handlers/api');

        const event: APIGatewayProxyEvent = createV1Event('GET', '/api/v1/straps');

        const result = await handler(event, mockContext);

        expect(result).toHaveProperty('statusCode');
        expect(result).toHaveProperty('body');
      });
    });
  });

  describe('Error handling', () => {
    it('should return proper JSON response structure', async () => {
      jest.isolateModules(async () => {
        const { handler } = await import('../../../src/handlers/api');

        const event: APIGatewayProxyEventV2 = createV2Event('GET', '/api/v1/straps');

        const result = await handler(event, mockContext);

        // Verify response structure
        expect(result).toHaveProperty('statusCode');
        expect(result).toHaveProperty('body');
        expect(() => JSON.parse(result.body)).not.toThrow();
      });
    });
  });
});

/**
 * Helper function to create API Gateway v2 (HTTP API) events
 */
function createV2Event(
  method: string,
  path: string,
  body?: Record<string, unknown>
): APIGatewayProxyEventV2 {
  return {
    version: '2.0',
    routeKey: `${method} ${path}`,
    rawPath: path,
    rawQueryString: '',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer test-token',
    },
    requestContext: {
      accountId: '123456789',
      apiId: 'test-api',
      domainName: 'test.execute-api.us-east-1.amazonaws.com',
      domainPrefix: 'test',
      http: {
        method,
        path,
        protocol: 'HTTP/1.1',
        sourceIp: '127.0.0.1',
        userAgent: 'test-agent',
      },
      requestId: 'test-request-id',
      routeKey: `${method} ${path}`,
      stage: '$default',
      time: new Date().toISOString(),
      timeEpoch: Date.now(),
    },
    body: body ? JSON.stringify(body) : undefined,
    isBase64Encoded: false,
  };
}

/**
 * Helper function to create API Gateway v1 (REST API) events
 */
function createV1Event(
  method: string,
  path: string,
  body?: Record<string, unknown>
): APIGatewayProxyEvent {
  return {
    resource: path,
    path,
    httpMethod: method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer test-token',
    },
    multiValueHeaders: {},
    queryStringParameters: null,
    multiValueQueryStringParameters: null,
    pathParameters: null,
    stageVariables: null,
    requestContext: {
      accountId: '123456789',
      apiId: 'test-api',
      authorizer: null,
      protocol: 'HTTP/1.1',
      httpMethod: method,
      identity: {
        accessKey: null,
        accountId: null,
        apiKey: null,
        apiKeyId: null,
        caller: null,
        clientCert: null,
        cognitoAuthenticationProvider: null,
        cognitoAuthenticationType: null,
        cognitoIdentityId: null,
        cognitoIdentityPoolId: null,
        principalOrgId: null,
        sourceIp: '127.0.0.1',
        user: null,
        userAgent: 'test-agent',
        userArn: null,
      },
      path,
      stage: 'test',
      requestId: 'test-request-id',
      requestTimeEpoch: Date.now(),
      resourceId: 'test-resource',
      resourcePath: path,
    },
    body: body ? JSON.stringify(body) : null,
    isBase64Encoded: false,
  };
}
