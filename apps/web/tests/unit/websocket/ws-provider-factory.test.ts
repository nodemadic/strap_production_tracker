/**
 * Unit Tests for WebSocket Provider Factory
 * Story 6.7: Unit Test Suite Enhancement - Phase 7 AC 10
 */
import {
  getWSProviderType,
  getWSUrl,
  createWSProvider,
  createWSProviderByType,
} from '../../../src/websocket/ws-provider-factory';
import { LocalWSProvider } from '../../../src/websocket/local-ws-provider';
import { ApiGatewayWSProvider } from '../../../src/websocket/api-gateway-ws-provider';
import { server } from '../../utils/msw/server';

// Mock the providers
vi.mock('../../../src/websocket/local-ws-provider', () => ({
  LocalWSProvider: vi.fn().mockImplementation(() => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
    getConnectionState: vi.fn().mockReturnValue('disconnected'),
  })),
}));

vi.mock('../../../src/websocket/api-gateway-ws-provider', () => ({
  ApiGatewayWSProvider: vi.fn().mockImplementation(() => ({
    connect: vi.fn(),
    disconnect: vi.fn(),
    getConnectionState: vi.fn().mockReturnValue('disconnected'),
  })),
}));

describe('ws-provider-factory', () => {
  const originalEnv = { ...import.meta.env };

  // Close MSW server to prevent WebSocket interception conflicts
  beforeAll(() => {
    server.close();
  });

  afterAll(() => {
    server.listen({ onUnhandledRequest: 'error' });
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    // Reset environment
    Object.assign(import.meta.env, originalEnv);
  });

  describe('getWSProviderType', () => {
    it('should return "local" for VITE_WS_PROVIDER=local', () => {
      import.meta.env.VITE_WS_PROVIDER = 'local';
      expect(getWSProviderType()).toBe('local');
    });

    it('should return "local" for VITE_WS_PROVIDER=native', () => {
      import.meta.env.VITE_WS_PROVIDER = 'native';
      expect(getWSProviderType()).toBe('local');
    });

    it('should return "apigateway" for VITE_WS_PROVIDER=apigateway', () => {
      import.meta.env.VITE_WS_PROVIDER = 'apigateway';
      expect(getWSProviderType()).toBe('apigateway');
    });

    it('should return "local" for VITE_WS_PROVIDER=socketio (deprecated)', () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      import.meta.env.VITE_WS_PROVIDER = 'socketio';

      expect(getWSProviderType()).toBe('local');
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('deprecated'));

      consoleSpy.mockRestore();
    });

    it('should return "local" by default when not set', () => {
      delete (import.meta.env as any).VITE_WS_PROVIDER;
      expect(getWSProviderType()).toBe('local');
    });

    it('should be case insensitive', () => {
      import.meta.env.VITE_WS_PROVIDER = 'LOCAL';
      expect(getWSProviderType()).toBe('local');

      import.meta.env.VITE_WS_PROVIDER = 'APIGATEWAY';
      expect(getWSProviderType()).toBe('apigateway');
    });
  });

  describe('getWSUrl', () => {
    it('should return VITE_WS_URL when set', () => {
      import.meta.env.VITE_WS_URL = 'ws://custom:3002/ws';
      expect(getWSUrl()).toBe('ws://custom:3002/ws');
    });

    it('should return default URL when not set', () => {
      // Delete the property to simulate it not being set (setting to undefined doesn't work)
      delete (import.meta.env as any).VITE_WS_URL;
      expect(getWSUrl()).toBe('ws://localhost:3001/ws');
    });
  });

  describe('createWSProvider', () => {
    it('should create LocalWSProvider for local provider type', () => {
      import.meta.env.VITE_WS_PROVIDER = 'local';
      import.meta.env.VITE_WS_URL = 'ws://localhost:3001/ws';

      const provider = createWSProvider('test-token');

      expect(LocalWSProvider).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'ws://localhost:3001/ws',
          token: 'test-token',
        })
      );
    });

    it('should create ApiGatewayWSProvider for apigateway provider type', () => {
      import.meta.env.VITE_WS_PROVIDER = 'apigateway';
      import.meta.env.VITE_WS_URL = 'wss://api.example.com/ws';

      const provider = createWSProvider('test-token');

      expect(ApiGatewayWSProvider).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'wss://api.example.com/ws',
          token: 'test-token',
        })
      );
    });

    it('should pass additional options', () => {
      import.meta.env.VITE_WS_PROVIDER = 'local';
      import.meta.env.VITE_WS_URL = 'ws://localhost:3001/ws';

      const provider = createWSProvider('test-token', {
        autoReconnect: false,
        maxReconnectAttempts: 3,
      });

      expect(LocalWSProvider).toHaveBeenCalledWith(
        expect.objectContaining({
          autoReconnect: false,
          maxReconnectAttempts: 3,
        })
      );
    });
  });

  describe('createWSProviderByType', () => {
    const config = {
      url: 'ws://test:3000/ws',
      token: 'test-token',
    };

    it('should create LocalWSProvider for "local" type', () => {
      createWSProviderByType('local', config);
      expect(LocalWSProvider).toHaveBeenCalledWith(config);
    });

    it('should create LocalWSProvider for "native" type', () => {
      createWSProviderByType('native', config);
      expect(LocalWSProvider).toHaveBeenCalledWith(config);
    });

    it('should create ApiGatewayWSProvider for "apigateway" type', () => {
      createWSProviderByType('apigateway', config);
      expect(ApiGatewayWSProvider).toHaveBeenCalledWith(config);
    });

    it('should create LocalWSProvider for "socketio" type (backwards compat)', () => {
      createWSProviderByType('socketio', config);
      expect(LocalWSProvider).toHaveBeenCalledWith(config);
    });

    it('should create LocalWSProvider for unknown type', () => {
      createWSProviderByType('unknown' as any, config);
      expect(LocalWSProvider).toHaveBeenCalledWith(config);
    });
  });
});
