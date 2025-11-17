/**
 * CORS Configuration Integration Tests
 * Story 1.4: Core API Framework
 */

import request from 'supertest';
import app from '../../../src/app';

describe('CORS Configuration', () => {
  it('should include CORS headers in responses', async () => {
    const response = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');

    expect(response.headers['access-control-allow-origin']).toBeDefined();
  });

  it('should allow credentials', async () => {
    const response = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');

    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });

  it('should handle OPTIONS preflight requests', async () => {
    const response = await request(app)
      .options('/api/v1/health')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET');

    expect(response.status).toBe(204);
  });
});
