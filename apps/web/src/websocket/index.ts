/**
 * WebSocket Module
 *
 * Story 6.6.11: Frontend WebSocket Provider
 *
 * Exports for the WebSocket provider system.
 */

// Types and interfaces
export type {
  WSProvider,
  WSProviderConfig,
  WSMessage,
  MessageHandler,
  ConnectionStateHandler,
  ErrorHandler,
  ConnectionState,
  WSProviderMetrics,
} from './ws-provider.interface';

// Provider implementations
export { LocalWSProvider } from './local-ws-provider';
export { ApiGatewayWSProvider } from './api-gateway-ws-provider';

// Factory
export {
  createWSProvider,
  createWSProviderByType,
  getWSProviderType,
  getWSUrl,
  type WSProviderType,
} from './ws-provider-factory';
