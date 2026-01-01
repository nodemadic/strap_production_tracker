/**
 * Integration Tests for Logout Endpoint
 * Story 1.3: Modular Authentication System with RBAC
 * Story 6.6.5: Removed Redis references (tokens are JWT-based now)
 *
 * NOTE: Auth is now external via Cognito/MockAuth.
 * - MockAuth accepts ANY username/password (no validation)
 * - User records use 'username' as primary key (no 'id' field)
 * - No 'passwordHash' field in User model
 */

import request from 'supertest';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('POST /api/v1/auth/logout', () => {
  const testUsername = 'logout-test-user';
  let refreshToken: string;

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();

    // Create test user with username as primary key (no passwordHash - auth is external)
    await prisma.user.create({
      data: {
        username: testUsername,
        email: 'logout-test@example.com',
        name: 'Logout Test User',
        role: 'Engineer',
        isActive: true,
      },
    });

    // Get fresh tokens for this test using MockAuth
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: testUsername,
        password: 'AnyPassword!',
      });

    refreshToken = response.body.refreshToken;
  });

  afterEach(async () => {
    // Cleanup after each test
    await cleanupDatabase();
  });

  it('should successfully logout and clear refresh token', async () => {
    const response = await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  it('should invalidate refresh token after logout', async () => {
    // Logout
    await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken });

    // Try to use refresh token - should fail
    const refreshResponse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken });

    expect(refreshResponse.status).toBe(401);
    expect(refreshResponse.body.success).toBe(false);
    expect(refreshResponse.body.error.message).toContain('Invalid or expired refresh token');
  });

  it('should return 200 even with invalid refresh token format (graceful handling)', async () => {
    const response = await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken: 'invalid-format' });

    // Logout should succeed even if token is invalid (idempotent operation)
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  it('should return 400 for missing refresh token', async () => {
    const response = await request(app)
      .post('/api/v1/auth/logout')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('should handle logout of already logged out token gracefully', async () => {
    // First logout
    const firstResponse = await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken });

    expect(firstResponse.status).toBe(200);

    // Second logout with same token
    const secondResponse = await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken });

    // Should still succeed (idempotent)
    expect(secondResponse.status).toBe(200);
    expect(secondResponse.body.success).toBe(true);
  });

  // Note: Story 6.6.5 - Removed Redis token storage test
  // Tokens are now JWT-based and validated by signature, not Redis storage

  it('should not invalidate access tokens (access tokens remain valid until expiry)', async () => {
    // Get tokens
    const loginResponse = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: testUsername,
        password: 'AnyPassword!',
      });

    const accessToken = loginResponse.body.token;
    const logoutRefreshToken = loginResponse.body.refreshToken;

    // Logout
    await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken: logoutRefreshToken });

    // Access token should still work for protected endpoints
    const meResponse = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(meResponse.status).toBe(200);
    expect(meResponse.body.username).toBe(testUsername);
  });
});
