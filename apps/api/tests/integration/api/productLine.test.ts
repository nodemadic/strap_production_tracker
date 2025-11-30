/**
 * Integration Tests for Product Line Endpoints
 * Story 5.4: Product Line Management
 */

import request from 'supertest';
import bcrypt from 'bcrypt';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';

describe('Product Line API', () => {
  let engineerUser: any;
  let adminUser: any;
  let technicianUser: any;
  let engineerToken: string;
  let adminToken: string;
  let technicianToken: string;

  beforeEach(async () => {
    await cleanupDatabase();

    const passwordHash = await bcrypt.hash('Test123!', 10);

    engineerUser = await prisma.user.create({
      data: {
        email: 'engineer-pl-test@example.com',
        name: 'Engineer User',
        passwordHash,
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        email: 'admin-pl-test@example.com',
        name: 'Admin User',
        passwordHash,
        role: 'Admin',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.create({
      data: {
        email: 'technician-pl-test@example.com',
        name: 'Technician User',
        passwordHash,
        role: 'Technician',
        isActive: true,
      },
    });

    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-pl-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-pl-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const techRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-pl-test@example.com', password: 'Test123!' });
    technicianToken = techRes.body.token;
  });

  afterEach(async () => {
    await cleanupDatabase();
  });

  describe('POST /api/v1/product-lines - Create Product Line', () => {
    it('should create a product line successfully with Engineer role', async () => {
      const response = await request(app)
        .post('/api/v1/product-lines')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Test Product Line',
          code: 'TEST',
          sizeOption: 'STANDARD',
          availableSizes: ['S', 'M', 'L'],
          description: 'A test product line',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe('Test Product Line');
      expect(response.body.data.code).toBe('TEST');
      expect(response.body.data.sizeOption).toBe('STANDARD');
      expect(response.body.data.availableSizes).toEqual(['S', 'M', 'L']);
      expect(response.body.data.isActive).toBe(true);
    });

    it('should create a product line with Admin role', async () => {
      const response = await request(app)
        .post('/api/v1/product-lines')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Admin Product Line',
          code: 'ADMIN',
          sizeOption: 'ONE_SIZE',
        });

      expect(response.status).toBe(201);
      expect(response.body.data.sizeOption).toBe('ONE_SIZE');
      expect(response.body.data.availableSizes).toBeNull();
    });

    it('should reject creation by Technician role', async () => {
      const response = await request(app)
        .post('/api/v1/product-lines')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          name: 'Unauthorized Product Line',
          code: 'UNAUTH',
          sizeOption: 'STANDARD',
          availableSizes: ['S'],
        });

      expect(response.status).toBe(403);
    });

    it('should normalize code to uppercase', async () => {
      const response = await request(app)
        .post('/api/v1/product-lines')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Uppercase Test',
          code: 'lower',
          sizeOption: 'ONE_SIZE',
        });

      expect(response.status).toBe(201);
      expect(response.body.data.code).toBe('LOWER');
    });

    it('should reject duplicate name', async () => {
      await prisma.productLine.create({
        data: {
          name: 'Duplicate Name',
          code: 'DUP1',
          sizeOption: 'ONE_SIZE',
        },
      });

      const response = await request(app)
        .post('/api/v1/product-lines')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Duplicate Name',
          code: 'DUP2',
          sizeOption: 'ONE_SIZE',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('PRODUCT_LINE_NAME_EXISTS');
    });

    it('should reject duplicate code', async () => {
      await prisma.productLine.create({
        data: {
          name: 'First Line',
          code: 'SAME',
          sizeOption: 'ONE_SIZE',
        },
      });

      const response = await request(app)
        .post('/api/v1/product-lines')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Second Line',
          code: 'same',
          sizeOption: 'ONE_SIZE',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('PRODUCT_LINE_CODE_EXISTS');
    });

    it('should require availableSizes for STANDARD sizeOption', async () => {
      const response = await request(app)
        .post('/api/v1/product-lines')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: 'Missing Sizes',
          code: 'MISS',
          sizeOption: 'STANDARD',
        });

      expect(response.status).toBe(400);
    });

    it('should reject empty name', async () => {
      const response = await request(app)
        .post('/api/v1/product-lines')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          name: '',
          code: 'EMPTY',
          sizeOption: 'ONE_SIZE',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/v1/product-lines - List Product Lines', () => {
    beforeEach(async () => {
      await prisma.productLine.createMany({
        data: [
          { name: 'Alpha Line', code: 'ALPH', sizeOption: 'STANDARD', availableSizes: ['S', 'M'], isActive: true },
          { name: 'Beta Line', code: 'BETA', sizeOption: 'ONE_SIZE', isActive: true },
          { name: 'Archived Line', code: 'ARCH', sizeOption: 'ONE_SIZE', isActive: false },
        ],
      });
    });

    it('should return all active product lines by default', async () => {
      const response = await request(app)
        .get('/api/v1/product-lines')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.total).toBe(2);
    });

    it('should filter by isActive=false', async () => {
      const response = await request(app)
        .get('/api/v1/product-lines?isActive=false')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe('Archived Line');
    });

    it('should return all when isActive=all', async () => {
      const response = await request(app)
        .get('/api/v1/product-lines?isActive=all')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(3);
    });

    it('should search by name', async () => {
      const response = await request(app)
        .get('/api/v1/product-lines?search=alpha')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe('Alpha Line');
    });

    it('should sort by name ascending by default', async () => {
      const response = await request(app)
        .get('/api/v1/product-lines')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data[0].name).toBe('Alpha Line');
      expect(response.body.data[1].name).toBe('Beta Line');
    });

    it('should sort by name descending', async () => {
      const response = await request(app)
        .get('/api/v1/product-lines?sortOrder=desc')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data[0].name).toBe('Beta Line');
      expect(response.body.data[1].name).toBe('Alpha Line');
    });
  });

  describe('GET /api/v1/product-lines/:id - Get Product Line', () => {
    let productLine: any;

    beforeEach(async () => {
      productLine = await prisma.productLine.create({
        data: {
          name: 'Detail Test Line',
          code: 'DETL',
          sizeOption: 'STANDARD',
          availableSizes: ['S', 'M', 'L'],
          description: 'A detailed product line',
        },
      });
    });

    it('should return product line by ID', async () => {
      const response = await request(app)
        .get(`/api/v1/product-lines/${productLine.id}`)
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe(productLine.id);
      expect(response.body.data.name).toBe('Detail Test Line');
      expect(response.body.data.workflows).toBeDefined();
    });

    it('should return 404 for non-existent ID', async () => {
      const response = await request(app)
        .get('/api/v1/product-lines/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(404);
    });

    it('should include associated workflows', async () => {
      // Create a workflow for this product line
      await prisma.workflow.create({
        data: {
          name: 'Test Workflow',
          productLine: 'Detail Test Line',
          productLineId: productLine.id,
          version: 1,
          steps: [],
          status: 'Published',
        },
      });

      const response = await request(app)
        .get(`/api/v1/product-lines/${productLine.id}`)
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.workflows).toHaveLength(1);
      expect(response.body.data.workflows[0].name).toBe('Test Workflow');
    });
  });

  describe('PUT /api/v1/product-lines/:id - Update Product Line', () => {
    let productLine: any;

    beforeEach(async () => {
      productLine = await prisma.productLine.create({
        data: {
          name: 'Update Test Line',
          code: 'UPDT',
          sizeOption: 'STANDARD',
          availableSizes: ['S', 'M'],
          description: 'Original description',
        },
      });
    });

    it('should update product line name', async () => {
      const response = await request(app)
        .put(`/api/v1/product-lines/${productLine.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ name: 'Updated Name' });

      expect(response.status).toBe(200);
      expect(response.body.data.name).toBe('Updated Name');
    });

    it('should update available sizes', async () => {
      const response = await request(app)
        .put(`/api/v1/product-lines/${productLine.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ availableSizes: ['XS', 'S', 'M', 'L', 'XL'] });

      expect(response.status).toBe(200);
      expect(response.body.data.availableSizes).toEqual(['XS', 'S', 'M', 'L', 'XL']);
    });

    it('should reject update by Technician', async () => {
      const response = await request(app)
        .put(`/api/v1/product-lines/${productLine.id}`)
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({ name: 'Unauthorized Update' });

      expect(response.status).toBe(403);
    });

    it('should reject duplicate name on update', async () => {
      await prisma.productLine.create({
        data: {
          name: 'Existing Name',
          code: 'EXST',
          sizeOption: 'ONE_SIZE',
        },
      });

      const response = await request(app)
        .put(`/api/v1/product-lines/${productLine.id}`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ name: 'Existing Name' });

      expect(response.status).toBe(400);
    });

    it('should return 404 for non-existent ID', async () => {
      const response = await request(app)
        .put('/api/v1/product-lines/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({ name: 'New Name' });

      expect(response.status).toBe(404);
    });
  });

  describe('DELETE /api/v1/product-lines/:id - Archive Product Line', () => {
    let productLine: any;

    beforeEach(async () => {
      productLine = await prisma.productLine.create({
        data: {
          name: 'Archive Test Line',
          code: 'ARCV',
          sizeOption: 'ONE_SIZE',
          isActive: true,
        },
      });
    });

    it('should archive a product line', async () => {
      const response = await request(app)
        .delete(`/api/v1/product-lines/${productLine.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.isActive).toBe(false);

      // Verify in database
      const archived = await prisma.productLine.findUnique({
        where: { id: productLine.id },
      });
      expect(archived?.isActive).toBe(false);
    });

    it('should reject archive by Technician', async () => {
      const response = await request(app)
        .delete(`/api/v1/product-lines/${productLine.id}`)
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(403);
    });

    it('should reject archive with active workflows', async () => {
      // Create active workflow
      await prisma.workflow.create({
        data: {
          name: 'Active Workflow',
          productLine: 'Archive Test Line',
          productLineId: productLine.id,
          version: 1,
          steps: [],
          status: 'Published',
        },
      });

      const response = await request(app)
        .delete(`/api/v1/product-lines/${productLine.id}`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('PRODUCT_LINE_HAS_ACTIVE_WORKFLOWS');
    });
  });

  describe('GET /api/v1/product-lines/:id/workflows - Get Product Line Workflows', () => {
    let productLine: any;

    beforeEach(async () => {
      productLine = await prisma.productLine.create({
        data: {
          name: 'Workflow Test Line',
          code: 'WKFL',
          sizeOption: 'STANDARD',
          availableSizes: ['S', 'M'],
        },
      });

      await prisma.workflow.createMany({
        data: [
          {
            name: 'Workflow A',
            productLine: 'Workflow Test Line',
            productLineId: productLine.id,
            version: 1,
            steps: [],
            status: 'Published',
            isDefault: true,
          },
          {
            name: 'Workflow B',
            productLine: 'Workflow Test Line',
            productLineId: productLine.id,
            version: 1,
            steps: [],
            status: 'Draft',
          },
        ],
      });
    });

    it('should return workflows for product line', async () => {
      const response = await request(app)
        .get(`/api/v1/product-lines/${productLine.id}/workflows`)
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(2);
    });

    it('should return 404 for non-existent product line', async () => {
      const response = await request(app)
        .get('/api/v1/product-lines/00000000-0000-0000-0000-000000000000/workflows')
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(404);
    });
  });

  describe('GET /api/v1/product-lines/:id/can-delete - Check Delete Protection', () => {
    let productLine: any;

    beforeEach(async () => {
      productLine = await prisma.productLine.create({
        data: {
          name: 'Can Delete Test',
          code: 'CNDL',
          sizeOption: 'ONE_SIZE',
        },
      });
    });

    it('should return canDelete=true for product line without dependencies', async () => {
      const response = await request(app)
        .get(`/api/v1/product-lines/${productLine.id}/can-delete`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.canDelete).toBe(true);
      expect(response.body.data.activeWorkflowCount).toBe(0);
      expect(response.body.data.activeStrapCount).toBe(0);
    });

    it('should return canDelete=false for product line with active workflows', async () => {
      await prisma.workflow.create({
        data: {
          name: 'Blocking Workflow',
          productLine: 'Can Delete Test',
          productLineId: productLine.id,
          version: 1,
          steps: [],
          status: 'Published',
        },
      });

      const response = await request(app)
        .get(`/api/v1/product-lines/${productLine.id}/can-delete`)
        .set('Authorization', `Bearer ${engineerToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data.canDelete).toBe(false);
      expect(response.body.data.activeWorkflowCount).toBe(1);
      expect(response.body.data.message).toContain('active workflow');
    });

    it('should reject check by Technician', async () => {
      const response = await request(app)
        .get(`/api/v1/product-lines/${productLine.id}/can-delete`)
        .set('Authorization', `Bearer ${technicianToken}`);

      expect(response.status).toBe(403);
    });
  });
});
