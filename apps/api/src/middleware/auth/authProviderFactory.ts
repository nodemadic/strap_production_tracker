/**
 * Auth Provider Factory
 *
 * Creates and returns the appropriate AuthProvider instance based on
 * the AUTH_PROVIDER environment variable.
 *
 * Supported providers:
 * - 'cognito': AWS Cognito authentication (production)
 * - 'mock': Mock JWT authentication for local development
 * - 'local': Alias for 'mock' (backwards compatibility)
 *
 * Story 6.5: Serverless Infrastructure Migration
 */

import { AuthProvider } from './AuthProvider';
import { CognitoAuthProvider } from './CognitoAuthProvider';
import { MockAuthProvider } from './MockAuthProvider';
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
    case 'cognito':
      logger.info('Using CognitoAuthProvider for authentication');
      authProviderInstance = new CognitoAuthProvider();
      return authProviderInstance;

    case 'mock':
    case 'local':
    case 'mock-company':
      // All local dev variants use MockAuthProvider (no bcrypt dependency)
      logger.info('Using MockAuthProvider for authentication (development mode)');
      authProviderInstance = new MockAuthProvider();
      return authProviderInstance;

    default:
      // In Lambda/production, default to Cognito; locally default to Mock
      if (process.env.AWS_LAMBDA_FUNCTION_NAME) {
        logger.warn(`Unknown auth provider "${providerType}", defaulting to CognitoAuthProvider in Lambda`);
        authProviderInstance = new CognitoAuthProvider();
      } else {
        logger.warn(`Unknown auth provider "${providerType}", defaulting to MockAuthProvider in local dev`);
        authProviderInstance = new MockAuthProvider();
      }
      return authProviderInstance;
  }
}

/**
 * Reset the auth provider instance (useful for testing)
 */
export function resetAuthProvider(): void {
  authProviderInstance = null;
}
