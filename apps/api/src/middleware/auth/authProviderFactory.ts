/**
 * Auth Provider Factory
 *
 * Creates and returns the appropriate AuthProvider instance based on
 * the AUTH_PROVIDER environment variable.
 *
 * Supported providers:
 * - 'local': Local JWT authentication with bcrypt password verification
 * - 'mock-company': Mock external auth provider for testing SSO migration
 * - 'cognito': AWS Cognito User Pools authentication
 * - 'sso': (Future) Single Sign-On provider
 */

import { AuthProvider } from './AuthProvider';
import { LocalAuthProvider } from './LocalAuthProvider';
import { MockCompanyAuthProvider } from './MockCompanyAuthProvider';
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

  switch (providerType) {
    case 'local':
      logger.info('Using LocalAuthProvider for authentication');
      authProviderInstance = new LocalAuthProvider();
      return authProviderInstance;

    case 'mock-company':
      logger.info('Using MockCompanyAuthProvider for authentication');
      authProviderInstance = new MockCompanyAuthProvider();
      return authProviderInstance;

    case 'cognito':
      logger.info('Using CognitoAuthProvider for authentication');
      authProviderInstance = new CognitoAuthProvider();
      return authProviderInstance;

    case 'sso':
      // Placeholder for future SSO implementation
      throw new Error('SSO provider not yet implemented. Please use "local", "mock-company", or "cognito".');

    default:
      logger.warn(`Unknown auth provider "${providerType}", falling back to LocalAuthProvider`);
      authProviderInstance = new LocalAuthProvider();
      return authProviderInstance;
  }
}

/**
 * Reset the auth provider instance (useful for testing)
 */
export function resetAuthProvider(): void {
  authProviderInstance = null;
}
