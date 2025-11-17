/**
 * Integration Tests for Logout Endpoint
 * Story 1.3: Modular Authentication System with RBAC
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { redisClient } from '../../../src/utils/redis';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('POST /api/v1/auth/logout', () => {
  let testUser: any;
  let refreshToken: string;

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();

    // Create test user
    const passwordHash = await bcrypt.hash('Test123!', 10);
    testUser = await prisma.user.create({
      data: {
        email: 'logout-test@example.com',
        name: 'Logout Test User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    // Get fresh tokens for this test
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'logout-test@example.com',
        password: 'Test123!',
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

  it('should verify refresh token is removed from Redis', async () => {
    // Parse refresh token to get Redis key
    const [userId, tokenId] = refreshToken.split(':');
    const redisKey = `refresh_token:${userId}:${tokenId}`;

    // Verify token exists in Redis before logout
    const tokenBefore = await redisClient.get(redisKey);
    expect(tokenBefore).toBeTruthy();

    // Logout
    await request(app)
      .post('/api/v1/auth/logout')
      .send({ refreshToken });

    // Verify token is removed from Redis
    const tokenAfter = await redisClient.get(redisKey);
    expect(tokenAfter).toBeNull();
  });

  it('should not invalidate access tokens (access tokens remain valid until expiry)', async () => {
    // Get tokens
    const loginResponse = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'logout-test@example.com',
        password: 'Test123!',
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
    expect(meResponse.body.email).toBe('logout-test@example.com');
  });
});
