/**
 * Integration Tests for Authentication Endpoints
 * Story 1.3: Modular Authentication System with RBAC
 * Story 6.6.5: Removed Redis references (tokens are JWT-based now)
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('POST /api/v1/auth/login', () => {
  let testUser: any;

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();

    // Create test user
    const passwordHash = await bcrypt.hash('Test123!', 10);
    testUser = await prisma.user.create({
      data: {
        email: 'integration-test@example.com',
        name: 'Integration Test User',
        passwordHash,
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
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'integration-test@example.com',
        password: 'Test123!',
      });

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('token');
    expect(response.body).toHaveProperty('refreshToken');
    expect(response.body).toHaveProperty('user');
    expect(response.body.user.email).toBe('integration-test@example.com');
    expect(response.body.user.role).toBe('Engineer');
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it('should return 401 for invalid credentials', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'integration-test@example.com',
        password: 'WrongPassword',
      });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error.message).toContain('Invalid email or password');
  });

  it('should return 401 for non-existent user', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'nonexistent@example.com',
        password: 'Test123!',
      });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('should return 400 for missing email', async () => {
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
        email: 'integration-test@example.com',
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('should return 400 for invalid email format', async () => {
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'not-an-email',
        password: 'Test123!',
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('should update lastLoginAt timestamp', async () => {
    await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'integration-test@example.com',
        password: 'Test123!',
      });

    const updatedUser = await prisma.user.findUnique({
      where: { id: testUser.id },
    });

    expect(updatedUser?.lastLoginAt).toBeTruthy();
    expect(updatedUser?.lastLoginAt).toBeInstanceOf(Date);
  });
});

describe('GET /api/v1/auth/me', () => {
  let testUser: any;
  let authToken: string;

  beforeAll(async () => {
    // Create test user
    const passwordHash = await bcrypt.hash('Test123!', 10);
    testUser = await prisma.user.create({
      data: {
        email: 'me-test@example.com',
        name: 'Me Test User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    // Login to get token
    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'me-test@example.com',
        password: 'Test123!',
      });

    authToken = response.body.token;
  });

  afterAll(async () => {
    if (testUser) {
      await prisma.user.delete({ where: { id: testUser.id } });
    }
    await prisma.$disconnect();
  });

  it('should return current user when authenticated', async () => {
    const response = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${authToken}`);

    expect(response.status).toBe(200);
    expect(response.body.email).toBe('me-test@example.com');
    expect(response.body.role).toBe('Engineer');
    expect(response.body.id).toBe(testUser.id);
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
