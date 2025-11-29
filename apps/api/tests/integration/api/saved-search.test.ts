/**
 * Integration Tests for Saved Search Endpoints
 * Story 5.3: Advanced Component Search - AC #5
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('Saved Search API', () => {
  let engineerUser: any;
  let adminUser: any;
  let engineerToken: string;
  let adminToken: string;
  let testComponents: any[];

  beforeEach(async () => {
    await cleanupDatabase();

    const passwordHash = await bcrypt.hash('Test123!', 10);

    engineerUser = await prisma.user.create({
      data: {
        email: 'engineer-savedsearch-test@example.com',
        name: 'Engineer User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: 'admin-savedsearch-test@example.com',
        name: 'Admin User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-savedsearch-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-savedsearch-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    // Create test components
    testComponents = await Promise.all([
      prisma.component.create({
        data: {
          sku: 'SAVED-SEARCH-001',
          name: 'Saved Search Component 1',
          category: 'Material',
          currentStock: 100,
          createdBy: adminUser.id,
        },
      }),
      prisma.component.create({
        data: {
          sku: 'SAVED-SEARCH-002',
          name: 'Saved Search Component 2',
          category: 'Material',
          currentStock: 100,
          createdBy: adminUser.id,
        },
      }),
    ]);
  });

  afterEach(async () => {
    await cleanupDatabase();
  });

  describe('POST /api/v1/saved-searches - Create Saved Search', () => {
    it('should create a saved search successfully', async () => {
      const response = await request(app)
        .post('/api/v1/saved-searches')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'My Test Search',
          filters: {
            componentFilters: [testComponents[0].id],
            statusFilters: ['Complete', 'InProgress'],
          },
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('My Test Search');
      expect(response.body.data.filters.componentFilters).toHaveLength(1);
      expect(response.body.data.filters.statusFilters).toHaveLength(2);
      expect(response.body.data.userId).toBe(engineerUser.id);
    });

    it('should reject duplicate search names for same user', async () => {
      // Create first search
      await request(app)
        .post('/api/v1/saved-searches')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Duplicate Search',
          filters: { componentFilters: [], statusFilters: [] },
        });

      // Try to create duplicate
      const response = await request(app)
        .post('/api/v1/saved-searches')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Duplicate Search',
          filters: { componentFilters: [], statusFilters: [] },
        });

      expect(response.status).toBe(400);
    });

    it('should allow same search name for different users', async () => {
      // Create search for engineer
      await request(app)
        .post('/api/v1/saved-searches')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Shared Name',
          filters: { componentFilters: [], statusFilters: [] },
        });

      // Create search with same name for admin
      const response = await request(app)
        .post('/api/v1/saved-searches')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Shared Name',
          filters: { componentFilters: [], statusFilters: [] },
        });

      expect(response.status).toBe(201);
    });

    it('should reject invalid component IDs', async () => {
      const response = await request(app)
        .post('/api/v1/saved-searches')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Invalid Components',
          filters: {
            componentFilters: ['00000000-0000-0000-0000-000000000000'],
            statusFilters: [],
          },
        });

      expect(response.status).toBe(400);
    });

    it('should reject empty name', async () => {
      const response = await request(app)
        .post('/api/v1/saved-searches')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: '',
          filters: { componentFilters: [], statusFilters: [] },
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/v1/saved-searches - List Saved Searches', () => {
    beforeEach(async () => {
      // Create test searches for engineer
      await prisma.savedSearch.createMany({
        data: [
          {
            userId: engineerUser.id,
            name: 'Search 1',
            filters: { componentFilters: [], statusFilters: [] },
          },
          {
            userId: engineerUser.id,
            name: 'Search 2',
            filters: { componentFilters: [], statusFilters: ['Complete'] },
          },
          {
            userId: adminUser.id,
            name: 'Admin Search',
            filters: { componentFilters: [], statusFilters: [] },
          },
        ],
      });
    });

    it('should return only the authenticated user\'s searches', async () => {
      const response = await request(app)
        .get('/api/v1/saved-searches')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.data.every((s: any) => s.userId === engineerUser.id)).toBe(true);
    });

    it('should return admin\'s searches for admin user', async () => {
      const response = await request(app)
        .get('/api/v1/saved-searches')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe('Admin Search');
    });
  });

  describe('GET /api/v1/saved-searches/:id - Get Saved Search', () => {
    let savedSearch: any;

    beforeEach(async () => {
      savedSearch = await prisma.savedSearch.create({
        data: {
          userId: engineerUser.id,
          name: 'Test Search',
          filters: {
            componentFilters: [testComponents[0].id],
            statusFilters: ['Complete'],
          },
        },
      });
    });

    it('should return a saved search by ID', async () => {
      const response = await request(app)
        .get(`/api/v1/saved-searches/${savedSearch.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(savedSearch.id);
      expect(response.body.data.name).toBe('Test Search');
    });

    it('should return 404 for non-existent search', async () => {
      const response = await request(app)
        .get('/api/v1/saved-searches/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(404);
    });

    it('should not allow access to another user\'s search', async () => {
      const response = await request(app)
        .get(`/api/v1/saved-searches/${savedSearch.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('PUT /api/v1/saved-searches/:id - Update Saved Search', () => {
    let savedSearch: any;

    beforeEach(async () => {
      savedSearch = await prisma.savedSearch.create({
        data: {
          userId: engineerUser.id,
          name: 'Original Name',
          filters: { componentFilters: [], statusFilters: [] },
        },
      });
    });

    it('should update saved search name', async () => {
      const response = await request(app)
        .put(`/api/v1/saved-searches/${savedSearch.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ name: 'Updated Name' });

      expect(response.status).toBe(200);
      expect(response.body.data.name).toBe('Updated Name');
    });

    it('should update saved search filters', async () => {
      const response = await request(app)
        .put(`/api/v1/saved-searches/${savedSearch.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          filters: {
            componentFilters: [testComponents[0].id],
            statusFilters: ['Complete'],
          },
        });

      expect(response.status).toBe(200);
      expect(response.body.data.filters.componentFilters).toHaveLength(1);
      expect(response.body.data.filters.statusFilters).toHaveLength(1);
    });

    it('should reject update with duplicate name', async () => {
      // Create another search
      await prisma.savedSearch.create({
        data: {
          userId: engineerUser.id,
          name: 'Existing Name',
          filters: { componentFilters: [], statusFilters: [] },
        },
      });

      const response = await request(app)
        .put(`/api/v1/saved-searches/${savedSearch.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ name: 'Existing Name' });

      expect(response.status).toBe(400);
    });

    it('should return 404 when updating non-existent search', async () => {
      const response = await request(app)
        .put('/api/v1/saved-searches/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ name: 'New Name' });

      expect(response.status).toBe(404);
    });

    it('should not allow updating another user\'s search', async () => {
      const response = await request(app)
        .put(`/api/v1/saved-searches/${savedSearch.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Hacked Name' });

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/v1/saved-searches/:id - Delete Saved Search', () => {
    let savedSearch: any;

    beforeEach(async () => {
      savedSearch = await prisma.savedSearch.create({
        data: {
          userId: engineerUser.id,
          name: 'To Delete',
          filters: { componentFilters: [], statusFilters: [] },
        },
      });
    });

    it('should delete a saved search', async () => {
      const response = await request(app)
        .delete(`/api/v1/saved-searches/${savedSearch.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(204);

      // Verify deletion
      const deleted = await prisma.savedSearch.findUnique({
        where: { id: savedSearch.id },
      });
      expect(deleted).toBeNull();
    });

    it('should return 404 for non-existent search', async () => {
      const response = await request(app)
        .delete('/api/v1/saved-searches/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(404);
    });

    it('should not allow deleting another user\'s search', async () => {
      const response = await request(app)
        .delete(`/api/v1/saved-searches/${savedSearch.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);

      // Verify not deleted
      const stillExists = await prisma.savedSearch.findUnique({
        where: { id: savedSearch.id },
      });
      expect(stillExists).not.toBeNull();
    });
  });
});
