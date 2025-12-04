/**
 * Broadcaster Factory Tests
 * Story 6.0.5: Remove Socket.io
 * Tests factory returns correct broadcaster based on config
 */

import { createBroadcaster } from '../../../src/websocket/broadcaster-factory';
import { NoOpBroadcaster } from '../../../src/websocket/noop-broadcaster';
import { ApiGatewayBroadcaster } from '../../../src/websocket/api-gateway-broadcaster';
import { config } from '../../../src/utils/config';

// Mock the config module
jest.mock('../../../src/utils/config', () => ({
  config: {
    websocketProvider: 'noop',
    awsApiGatewayEndpoint: '',
    dynamoDbConnectionsTable: '',
    cognitoRegion: 'us-east-1',
  },
}));

// Mock the logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

// Mock ApiGatewayBroadcaster to avoid AWS SDK initialization
jest.mock('../../../src/websocket/api-gateway-broadcaster', () => ({
  ApiGatewayBroadcaster: jest.fn().mockImplementation(() => ({
    broadcastToRoom: jest.fn(),
    broadcastToUser: jest.fn(),
    isConnected: jest.fn().mockReturnValue(true),
  })),
}));

describe('createBroadcaster', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('NoOpBroadcaster', () => {
    it('should return NoOpBroadcaster when WEBSOCKET_PROVIDER=noop', () => {
      (config as any).websocketProvider = 'noop';

      const broadcaster = createBroadcaster();

      expect(broadcaster).toBeInstanceOf(NoOpBroadcaster);
    });
  });

  describe('ApiGatewayBroadcaster', () => {
    it('should return ApiGatewayBroadcaster when WEBSOCKET_PROVIDER=apigateway with valid config', () => {
      (config as any).websocketProvider = 'apigateway';
      (config as any).awsApiGatewayEndpoint = 'wss://test.execute-api.us-east-1.amazonaws.com/prod';
      (config as any).dynamoDbConnectionsTable = 'test-connections-table';

      const broadcaster = createBroadcaster();

      expect(ApiGatewayBroadcaster).toHaveBeenCalledWith({
        endpoint: 'wss://test.execute-api.us-east-1.amazonaws.com/prod',
        tableName: 'test-connections-table',
        region: 'us-east-1',
      });
      expect(broadcaster).toBeDefined();
    });

    it('should throw error when WEBSOCKET_PROVIDER=apigateway but AWS_APIGATEWAY_ENDPOINT is missing', () => {
      (config as any).websocketProvider = 'apigateway';
      (config as any).awsApiGatewayEndpoint = '';
      (config as any).dynamoDbConnectionsTable = 'test-connections-table';

      expect(() => createBroadcaster()).toThrow(
        'ApiGatewayBroadcaster requires AWS_APIGATEWAY_ENDPOINT and DYNAMODB_CONNECTIONS_TABLE'
      );
    });

    it('should throw error when WEBSOCKET_PROVIDER=apigateway but DYNAMODB_CONNECTIONS_TABLE is missing', () => {
      (config as any).websocketProvider = 'apigateway';
      (config as any).awsApiGatewayEndpoint = 'wss://test.execute-api.us-east-1.amazonaws.com/prod';
      (config as any).dynamoDbConnectionsTable = '';

      expect(() => createBroadcaster()).toThrow(
        'ApiGatewayBroadcaster requires AWS_APIGATEWAY_ENDPOINT and DYNAMODB_CONNECTIONS_TABLE'
      );
    });

    it('should throw error when both AWS_APIGATEWAY_ENDPOINT and DYNAMODB_CONNECTIONS_TABLE are missing', () => {
      (config as any).websocketProvider = 'apigateway';
      (config as any).awsApiGatewayEndpoint = '';
      (config as any).dynamoDbConnectionsTable = '';

      expect(() => createBroadcaster()).toThrow(
        'ApiGatewayBroadcaster requires AWS_APIGATEWAY_ENDPOINT and DYNAMODB_CONNECTIONS_TABLE'
      );
    });
  });

  describe('Unknown provider', () => {
    it('should throw error for unknown WEBSOCKET_PROVIDER value', () => {
      (config as any).websocketProvider = 'unknown-provider';

      expect(() => createBroadcaster()).toThrow(
        "Unknown WEBSOCKET_PROVIDER: unknown-provider. Valid values: 'noop', 'apigateway'"
      );
    });

    it('should throw error for socketio WEBSOCKET_PROVIDER (no longer supported)', () => {
      (config as any).websocketProvider = 'socketio';

      expect(() => createBroadcaster()).toThrow(
        "Unknown WEBSOCKET_PROVIDER: socketio. Valid values: 'noop', 'apigateway'"
      );
    });
  });
});
