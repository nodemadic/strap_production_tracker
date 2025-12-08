/**
 * Integration Tests for Token Refresh Endpoint
 * Story 1.3: Modular Authentication System with RBAC
 * Story 6.6.5: Removed Redis references (tokens are JWT-based now)
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('POST /api/v1/auth/refresh', () => {
  let testUser: any;
  let refreshToken: string;
  let accessToken: string;

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();

    // Create test user
    const passwordHash = await bcrypt.hash('Test123!', 10);
    testUser = await prisma.user.create({
      data: {
        email: 'refresh-test@example.com',
        name: 'Refresh Test User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    // Login to get tokens
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'refresh-test@example.com',
        password: 'Test123!',
      });

    accessToken = response.body.token;
    refreshToken = response.body.refreshToken;
  });

  afterEach(async () => {
    // Cleanup after each test
    await cleanupDatabase();
  });

  it('should return new token pair with valid refresh token', async () => {
    // Get fresh tokens for this test
    const loginResponse = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'refresh-test@example.com',
        password: 'Test123!',
      });

    const testAccessToken = loginResponse.body.token;
    const testRefreshToken = loginResponse.body.refreshToken;

    // Wait 1 second to ensure new JWT has different timestamp (iat claim)
    await new Promise(resolve => setTimeout(resolve, 1000));

    const response = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: testRefreshToken });

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('token');
    expect(response.body).toHaveProperty('refreshToken');
    expect(response.body.token).not.toBe(testAccessToken); // New token should be different
    expect(response.body.refreshToken).not.toBe(testRefreshToken); // Refresh token should rotate
  });

  it('should invalidate old refresh token after use (token rotation)', async () => {
    // Get fresh tokens for this test
    const loginResponse = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'refresh-test@example.com',
        password: 'Test123!',
      });

    const testRefreshToken = loginResponse.body.refreshToken;

    // First refresh - should succeed
    const firstResponse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: testRefreshToken });

    expect(firstResponse.status).toBe(200);

    // Second refresh with same token - should fail (token was rotated)
    const secondResponse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: testRefreshToken });

    expect(secondResponse.status).toBe(401);
    expect(secondResponse.body.success).toBe(false);
    expect(secondResponse.body.error.message).toContain('Invalid or expired refresh token');
  });

  it('should return 401 for invalid refresh token format', async () => {
    const response = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: 'invalid-format' });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.message).toContain('Invalid refresh token format');
  });

  it('should return 401 for non-existent refresh token', async () => {
    const response = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: 'user-id-123:non-existent-token-id' });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('should return 400 for missing refresh token', async () => {
    const response = await request(app)
      .post('/api/v1/auth/refresh')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('should return 401 if user becomes inactive after token issuance', async () => {
    // Get fresh tokens
    const loginResponse = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'refresh-test@example.com',
        password: 'Test123!',
      });

    const userRefreshToken = loginResponse.body.refreshToken;

    // Deactivate user
    await prisma.user.update({
      where: { id: testUser.id },
      data: { isActive: false },
    });

    // Try to refresh - should fail
    const response = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: userRefreshToken });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);

    // Reactivate user for cleanup
    await prisma.user.update({
      where: { id: testUser.id },
      data: { isActive: true },
    });
  });

  it('should verify new access token works for protected endpoints', async () => {
    // Get fresh tokens for this test
    const loginResponse = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'refresh-test@example.com',
        password: 'Test123!',
      });

    const testRefreshToken = loginResponse.body.refreshToken;

    // Refresh tokens
    const refreshResponse = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: testRefreshToken });

    const newAccessToken = refreshResponse.body.token;

    // Use new access token to access protected endpoint
    const meResponse = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${newAccessToken}`);

    expect(meResponse.status).toBe(200);
    expect(meResponse.body.email).toBe('refresh-test@example.com');
  });
});
