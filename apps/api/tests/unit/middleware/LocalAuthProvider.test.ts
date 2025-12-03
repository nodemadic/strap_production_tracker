/**
 * Unit Tests for LocalAuthProvider
 * Story 1.3: Modular Authentication System with RBAC
 *
 * TODO: Story 6.0.2 - These tests are temporarily disabled pending Cognito stabilization.
 * LocalAuthProvider relies on passwordHash which has been removed from the User model
 * as part of the Cognito migration.
 * These tests should be re-enabled if/when local auth is restored.
 */

// TODO: Story 6.0.2 - Re-enable these tests if local auth is restored
describe('LocalAuthProvider', () => {
  describe.skip('authenticate', () => {
    it.todo('should authenticate with valid credentials');
    it.todo('should throw UnauthorizedError for non-existent user');
    it.todo('should throw UnauthorizedError for invalid password');
    it.todo('should store refresh token in Redis');
  });

  describe.skip('verify', () => {
    it.todo('should verify valid JWT token');
    it.todo('should throw UnauthorizedError for expired token');
    it.todo('should throw UnauthorizedError for invalid token');
    it.todo('should throw UnauthorizedError for token with wrong secret');
  });

  describe.skip('refresh', () => {
    it.todo('should refresh valid refresh token');
    it.todo('should throw UnauthorizedError for invalid refresh token format');
    it.todo('should throw UnauthorizedError for non-existent refresh token');
    it.todo('should throw UnauthorizedError for inactive user');
  });

  describe.skip('revokeRefreshToken', () => {
    it.todo('should revoke valid refresh token');
    it.todo('should handle invalid refresh token format gracefully');
  });
});
