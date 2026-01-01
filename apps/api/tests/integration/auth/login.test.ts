/**
 * Integration Tests for Authentication Endpoints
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

describe('POST /api/v1/auth/login', () => {
  const testUsername = 'integration-test-user';

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();

    // Create test user with username as primary key (no passwordHash - auth is external)
    await prisma.user.create({
      data: {
        username: testUsername,
        email: 'integration-test@example.com',
        name: 'Integration Test User',
        role: 'Engineer',
        isActive: true,
      },
    });
  });

  afterEach(async () => {
    // Cleanup after each test
    await cleanupDatabase();
  });

  it('should return tokens on successful login', async () => {
    // MockAuth accepts any username/password combination
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: testUsername,
        password: 'AnyPassword123!',
      });

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('token');
    expect(response.body).toHaveProperty('refreshToken');
    expect(response.body).toHaveProperty('user');
    expect(response.body.user.username).toBe(testUsername);
    // MockAuth returns 'Admin' role by default
    expect(response.body.user.role).toBe('Admin');
  });

  it('should accept any password with MockAuth (no password validation)', async () => {
    // MockAuth accepts ANY credentials - this tests the mock behavior
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: testUsername,
        password: 'CompletelyDifferentPassword',
      });

    // MockAuth always succeeds
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('token');
  });

  it('should accept login for non-existent user (MockAuth creates virtual users)', async () => {
    // MockAuth accepts any username - user doesn't need to exist in DB
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: 'nonexistent-user',
        password: 'AnyPassword!',
      });

    // MockAuth always succeeds - it doesn't check DB
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('token');
  });

  it('should return 400 for missing username', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        password: 'Test123!',
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('should return 400 for missing password', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: testUsername,
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });
});

describe('GET /api/v1/auth/me', () => {
  let authToken: string;
  const testUsername = 'me-test-user';

  beforeAll(async () => {
    // Clean database first
    await cleanupDatabase();

    // Create test user with username as primary key
    await prisma.user.create({
      data: {
        username: testUsername,
        email: 'me-test@example.com',
        name: 'Me Test User',
        role: 'Engineer',
        isActive: true,
      },
    });

    // Login to get token using MockAuth
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        username: testUsername,
        password: 'AnyPassword!',
      });

    authToken = response.body.token;
  });

  afterAll(async () => {
    await cleanupDatabase();
    await prisma.$disconnect();
  });

  it('should return current user when authenticated', async () => {
    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${authToken}`);

    expect(response.status).toBe(200);
    // MockAuth returns the username-based user info
    expect(response.body.username).toBe(testUsername);
    // MockAuth returns 'Admin' role
    expect(response.body.role).toBe('Admin');
  });

  it('should return 401 when no token provided', async () => {
    const response = await request(app).get('/api/v1/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('should return 401 for invalid token', async () => {
    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid-token');

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });
});
