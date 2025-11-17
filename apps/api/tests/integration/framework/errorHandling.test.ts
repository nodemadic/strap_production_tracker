/**
 * Error Handling Integration Tests
 * Story 1.4: Core API Framework
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/app';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('Error Handling Middleware', () => {
  let testUser: any;
  let authToken: string;

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();

    // Create test user for authenticated requests
    const passwordHash = await bcrypt.hash('Test123!', 10);
    testUser = await prisma.user.create({
      data: {
        email: 'error-test@example.com',
        name: 'Error Test User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    // Get auth token
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'error-test@example.com', password: 'Test123!' });
    authToken = loginRes.body.token;
  });

  afterEach(async () => {
    // Cleanup after each test
    await cleanupDatabase();
  });

  describe('404 Not Found', () => {
    it('should return standardized 404 error for non-existent routes', async () => {
      const response = await request(app)
        .get('/api/v1/nonexistent')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toHaveProperty('code', 'NOT_FOUND');
      expect(response.body.error).toHaveProperty('message');
      expect(response.body.error).toHaveProperty('timestamp');
      expect(response.body.error).toHaveProperty('requestId');
    });

    it('should include request details in 404 error message', async () => {
      const response = await request(app)
        .post('/api/v1/fake-route')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.error.message).toContain('POST');
      expect(response.body.error.message).toContain('/api/v1/fake-route');
    });
  });

  describe('Error Response Format', () => {
    it('should include all required error fields', async () => {
      const response = await request(app)
        .get('/api/v1/does-not-exist')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.body.error).toMatchObject({
        code: expect.any(String),
        message: expect.any(String),
        timestamp: expect.any(String),
        requestId: expect.any(String),
      });
    });

    it('should have valid ISO 8601 timestamp', async () => {
      const response = await request(app)
        .get('/api/v1/invalid')
        .set('Authorization', `Bearer ${authToken}`);

      const timestamp = new Date(response.body.error.timestamp);
      expect(timestamp.toString()).not.toBe('Invalid Date');
    });

    it('should have non-empty requestId', async () => {
      const response = await request(app)
        .get('/api/v1/missing')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.body.error.requestId).toBeTruthy();
      expect(response.body.error.requestId.length).toBeGreaterThan(0);
    });
  });
});
