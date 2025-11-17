/**
 * Health Check Endpoint Integration Tests
 * Story 1.4: Core API Framework
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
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

    // Create test user for authenticated requests
    const passwordHash = await bcrypt.hash('Test123!', 10);
    testUser = await prisma.user.create({
      data: {
        email: 'health-test@example.com',
        name: 'Health Test User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    // Get auth token
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'health-test@example.com', password: 'Test123!' });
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
