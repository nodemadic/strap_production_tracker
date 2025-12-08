/**
 * WebSocket Provider Factory
 *
 * Story 6.6.11: Frontend WebSocket Provider
 *
 * Creates the appropriate WebSocket provider based on environment configuration.
 * Uses VITE_WS_PROVIDER to determine which implementation to use:
 * - 'local' or 'native': LocalWSProvider (for local development with LocalWSAdapter)
 * - 'apigateway': ApiGatewayWSProvider (for AWS API Gateway WebSocket)
 * - 'socketio': Falls back to LocalWSProvider (for backwards compatibility)
 */

import type { WSProvider, WSProviderConfig } from './ws-provider.interface';
import { LocalWSProvider } from './local-ws-provider';
import { ApiGatewayWSProvider } from './api-gateway-ws-provider';

/**
 * Supported WebSocket provider types
 */
export type WSProviderType = 'local' | 'native' | 'apigateway' | 'socketio';

/**
 * Get the configured WebSocket provider type from environment
 */
export function getWSProviderType(): WSProviderType {
  const providerEnv = import.meta.env.VITE_WS_PROVIDER as string | undefined;

  // Map environment value to provider type
  switch (providerEnv?.toLowerCase()) {
    case 'local':
    case 'native':
      return 'local';
    case 'apigateway':
      return 'apigateway';
    case 'socketio':
      // Backwards compatibility - socketio now maps to local
      console.warn('WSProviderFactory: socketio provider is deprecated, using local provider');
      return 'local';
    default:
      // Default to local for development
      return 'local';
  }
}

/**
 * Get the WebSocket URL from environment
 */
export function getWSUrl(): string {
  return import.meta.env.VITE_WS_URL || 'ws://localhost:3001/ws';
}

/**
 * Create a WebSocket provider instance
 *
 * @param token - JWT token for authentication
 * @param options - Optional configuration overrides
 * @returns Configured WebSocket provider instance
 */
export function createWSProvider(
  token: string,
  options?: Partial<Omit<WSProviderConfig, 'url' | 'token'>>
): WSProvider {
  const providerType = getWSProviderType();
  const url = getWSUrl();

  const config: WSProviderConfig = {
    url,
    token,
    ...options,
  };

  switch (providerType) {
    case 'apigateway':
      return new ApiGatewayWSProvider(config);
    case 'local':
    default:
      return new LocalWSProvider(config);
  }
}

/**
 * Create a specific WebSocket provider by type
 * Useful for testing or explicit provider selection
 *
 * @param type - Provider type to create
 * @param config - Provider configuration
 * @returns Configured WebSocket provider instance
 */
export function createWSProviderByType(
  type: WSProviderType,
  config: WSProviderConfig
): WSProvider {
  switch (type) {
    case 'apigateway':
      return new ApiGatewayWSProvider(config);
    case 'local':
    case 'native':
    case 'socketio':
    default:
      return new LocalWSProvider(config);
  }
}
