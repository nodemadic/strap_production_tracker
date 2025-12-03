/**
 * Auth Provider Factory
 *
 * Creates and returns the appropriate AuthProvider instance based on
 * the AUTH_PROVIDER environment variable.
 *
 * Supported providers:
 * - 'cognito': AWS Cognito User Pools authentication
 *
 * Note: LocalAuthProvider and MockCompanyAuthProvider were removed in Story 6.0.3
 * as part of eliminating native binary dependencies (bcrypt, redis) for Lambda deployment.
 */

import { AuthProvider } from './AuthProvider';
import { CognitoAuthProvider } from './CognitoAuthProvider';
import { config } from '../../utils/config';
import { logger } from '../../utils/logger';

let authProviderInstance: AuthProvider | null = null;

/**
 * Get the configured authentication provider
 *
 * This function uses a singleton pattern to ensure only one provider
 * instance exists throughout the application lifecycle.
 *
 * @returns AuthProvider instance based on AUTH_PROVIDER env variable
 */
export function getAuthProvider(): AuthProvider {
  if (authProviderInstance) {
    return authProviderInstance;
  }

  const providerType = config.authProvider;

  if (providerType !== 'cognito') {
    throw new Error(
      `Unsupported auth provider "${providerType}". Only "cognito" is supported.`
    );
  }

  logger.info('Using CognitoAuthProvider for authentication');
  authProviderInstance = new CognitoAuthProvider();
  return authProviderInstance;
}

/**
 * Reset the auth provider instance (useful for testing)
 */
export function resetAuthProvider(): void {
  authProviderInstance = null;
}
