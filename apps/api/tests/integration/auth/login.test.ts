/**
 * Integration Tests for Authentication Endpoints
 * Story 1.3: Modular Authentication System with RBAC
 *
 * TODO: Story 6.0.2 - These tests are temporarily disabled pending Cognito stabilization.
 * The tests rely on bcrypt password hashes which are no longer used with Cognito authentication.
 * These tests should be re-enabled or rewritten once Cognito auth is fully operational.
 *
 * Original tests covered:
 * - POST /api/v1/auth/login - successful login, invalid credentials, non-existent user,
 *   missing email/password, invalid email format, lastLoginAt update
 * - GET /api/v1/auth/me - current user when authenticated, 401 when no token, 401 for invalid token
 */

// TODO: Story 6.0.2 - Re-enable these tests once Cognito authentication is stabilized
describe('Authentication Integration Tests', () => {
  describe.skip('POST /api/v1/auth/login', () => {
    it.todo('should return tokens on successful login');
    it.todo('should return 401 for invalid credentials');
    it.todo('should return 401 for non-existent user');
    it.todo('should return 400 for missing email');
    it.todo('should return 400 for missing password');
    it.todo('should return 400 for invalid email format');
    it.todo('should update lastLoginAt timestamp');
  });

  describe.skip('GET /api/v1/auth/me', () => {
    it.todo('should return current user when authenticated');
    it.todo('should return 401 when no token provided');
    it.todo('should return 401 for invalid token');
  });
});
