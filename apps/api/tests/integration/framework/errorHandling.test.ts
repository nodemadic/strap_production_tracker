/**
 * Error Handling Integration Tests
 * Story 1.4: Core API Framework
 */

import request from 'supertest';
import app from '../../../src/app';

describe('Error Handling Middleware', () => {
  describe('404 Not Found', () => {
    it('should return standardized 404 error for non-existent routes', async () => {
      const response = await request(app).get('/api/v1/nonexistent');

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toHaveProperty('code', 'NOT_FOUND');
      expect(response.body.error).toHaveProperty('message');
      expect(response.body.error).toHaveProperty('timestamp');
      expect(response.body.error).toHaveProperty('requestId');
    });

    it('should include request details in 404 error message', async () => {
      const response = await request(app).post('/api/v1/fake-route');

      expect(response.status).toBe(404);
      expect(response.body.error.message).toContain('POST');
      expect(response.body.error.message).toContain('/api/v1/fake-route');
    });
  });

  describe('Error Response Format', () => {
    it('should include all required error fields', async () => {
      const response = await request(app).get('/api/v1/does-not-exist');

      expect(response.body.error).toMatchObject({
        code: expect.any(String),
        message: expect.any(String),
        timestamp: expect.any(String),
        requestId: expect.any(String),
      });
    });

    it('should have valid ISO 8601 timestamp', async () => {
      const response = await request(app).get('/api/v1/invalid');

      const timestamp = new Date(response.body.error.timestamp);
      expect(timestamp.toString()).not.toBe('Invalid Date');
    });

    it('should have non-empty requestId', async () => {
      const response = await request(app).get('/api/v1/missing');

      expect(response.body.error.requestId).toBeTruthy();
      expect(response.body.error.requestId.length).toBeGreaterThan(0);
    });
  });
});
