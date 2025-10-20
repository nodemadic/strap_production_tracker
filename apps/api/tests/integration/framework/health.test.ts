/**
 * Health Check Endpoint Integration Tests
 * Story 1.4: Core API Framework
 */

import request from 'supertest';
import app from '../../../src/app';

describe('GET /api/v1/health', () => {
  it('should return 200 with health status', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('status', 'healthy');
    expect(response.body).toHaveProperty('timestamp');
    expect(response.body).toHaveProperty('version');
    expect(response.body).toHaveProperty('service', 'strap-tracker-api');
  });

  it('should return valid timestamp format', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    const timestamp = new Date(response.body.timestamp);
    expect(timestamp.toString()).not.toBe('Invalid Date');
  });
});

describe('GET /api/v1', () => {
  it('should return API information', async () => {
    const response = await request(app).get('/api/v1');

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('message');
    expect(response.body).toHaveProperty('version');
    expect(response.body).toHaveProperty('documentation', '/api-docs');
  });
});
