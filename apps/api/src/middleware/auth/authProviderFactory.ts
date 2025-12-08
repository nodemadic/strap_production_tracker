/**
 * Auth Provider Factory
 *
 * Creates and returns the appropriate AuthProvider instance based on
 * the AUTH_PROVIDER environment variable.
 *
 * Supported providers:
 * - 'cognito': AWS Cognito authentication (production)
 * - 'mock': Mock JWT authentication for local/dev environments
 *
 * Story 6.5: Serverless Infrastructure Migration
 *
 * Note: Uses dynamic imports to avoid loading Cognito dependencies
 * when using mock auth in local development.
 */

import { AuthProvider } from './AuthProvider';
import { MockAuthProvider } from './MockAuthProvider';
import { config } from '../../utils/config';
import { logger } from '../../utils/logger';

let authProviderInstance: AuthProvider | null = null;
let authProviderPromise: Promise<AuthProvider> | null = null;

/**
 * Get the configured authentication provider (async version)
 *
 * This function uses a singleton pattern to ensure only one provider
 * instance exists throughout the application lifecycle.
 * Uses dynamic imports to avoid loading Cognito SDK when not needed.
 *
 * @returns Promise<AuthProvider> instance based on AUTH_PROVIDER env variable
 */
export async function getAuthProviderAsync(): Promise<AuthProvider> {
  if (authProviderInstance) {
    return authProviderInstance;
  }

  if (authProviderPromise) {
    return authProviderPromise;
  }

  authProviderPromise = createAuthProvider();
  authProviderInstance = await authProviderPromise;
  return authProviderInstance;
}

/**
 * Get the configured authentication provider (sync version)
 *
 * Returns the cached instance or creates the appropriate provider.
 * Note: CognitoAuthProvider is loaded synchronously in Lambda environment
 * since all dependencies are bundled together.
 *
 * @returns AuthProvider instance
 */
export function getAuthProvider(): AuthProvider {
  if (authProviderInstance) {
    return authProviderInstance;
  }

  const providerType = config.authProvider;

  if (providerType === 'cognito') {
    // In Lambda, we can use synchronous require since AWS SDK is bundled
    if (process.env.AWS_LAMBDA_FUNCTION_NAME) {
      logger.info('Using CognitoAuthProvider for authentication');
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { CognitoAuthProvider } = require('./CognitoAuthProvider');
      const provider = new CognitoAuthProvider();
      authProviderInstance = provider;
      return provider;
    } else {
      // In local dev with cognito configured, fall back to mock
      logger.warn('Sync getAuthProvider() called with cognito provider in non-Lambda environment, using MockAuthProvider');
      authProviderInstance = new MockAuthProvider();
      return authProviderInstance;
    }
  }

  if (providerType === 'mock' || !providerType) {
    logger.info('Using MockAuthProvider for authentication (development mode)');
    authProviderInstance = new MockAuthProvider();
    return authProviderInstance;
  }

  // Default to mock for local development
  logger.info('Using MockAuthProvider for authentication (default)');
  authProviderInstance = new MockAuthProvider();
  return authProviderInstance;
}

/**
 * Create the appropriate auth provider based on configuration
 */
async function createAuthProvider(): Promise<AuthProvider> {
  const providerType = config.authProvider;

  switch (providerType) {
    case 'cognito':
      logger.info('Using CognitoAuthProvider for authentication');
      // Dynamic import to avoid loading AWS SDK when not needed
      const { CognitoAuthProvider } = await import('./CognitoAuthProvider');
      return new CognitoAuthProvider();

    case 'mock':
      logger.info('Using MockAuthProvider for authentication (development mode)');
      return new MockAuthProvider();

    default:
      // In Lambda/production, default to Cognito; locally default to Mock
      if (process.env.AWS_LAMBDA_FUNCTION_NAME) {
        logger.warn(`Unknown auth provider "${providerType}", defaulting to CognitoAuthProvider in Lambda`);
        const { CognitoAuthProvider } = await import('./CognitoAuthProvider');
        return new CognitoAuthProvider();
      } else {
        logger.warn(`Unknown auth provider "${providerType}", defaulting to MockAuthProvider in local dev`);
        return new MockAuthProvider();
      }
  }
}

/**
 * Reset the auth provider instance (useful for testing)
 */
export function resetAuthProvider(): void {
  authProviderInstance = null;
}
