/**
 * Health Check Endpoint Integration Tests
 * Story 1.4: Core API Framework
 */

import request from 'supertest';
import app from '../../../src/app';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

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
  let testUser: any;
  let authToken: string;

  beforeEach(async () => {
    // Clean database before each test for isolation
    await cleanupDatabase();

    // Create test user with username as primary key (no passwordHash - auth is external)
    testUser = await prisma.user.create({
      data: {
        username: 'health-test-user',
        email: 'health-test@example.com',
        name: 'Health Test User',
        role: 'Engineer',
        isActive: true,
      },
    });

    // Get auth token using MockAuth
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'health-test-user', password: 'Test123!' });
    authToken = loginRes.body.token;
  });

  afterEach(async () => {
    // Cleanup after each test
    await cleanupDatabase();
  });

  it('should return API information', async () => {
    const response = await request(app)
      .get('/api/v1')
      .set('Authorization', `Bearer ${authToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('message');
    expect(response.body).toHaveProperty('version');
    expect(response.body).toHaveProperty('documentation', '/api-docs');
  });
});
