/**
 * Integration Tests for Strap Search Endpoints
 * Story 5.3: Advanced Component Search
 */

import request from 'supertest';
import app from '../../../src/index';
import { prisma } from '../../../src/utils/prisma';
import { cleanupDatabase } from '../../utils/database-cleanup';
import { StrapStatus } from '@prisma/client';

describe('Strap Search API', () => {
  let engineerUser: any;
  let adminUser: any;
  let technicianUser: any;
  let engineerToken: string;
  let adminToken: string;
  let technicianToken: string;
  let testWorkflow: any;
  let testComponents: any[];

  beforeEach(async () => {
    // Clean database for test isolation
    await cleanupDatabase();

    // Create test users with different roles

    engineerUser = await prisma.user.create({
      data: {
        username: 'engineer-search-test',
        email: 'engineer-search-test@example.com',
        name: 'Engineer User',
        role: 'Engineer',
        isActive: true,
      },
    });

    adminUser = await prisma.user.create({
      data: {
        username: 'admin-search-test',
        email: 'admin-search-test@example.com',
        name: 'Admin User',
        role: 'Admin',
        isActive: true,
      },
    });

    technicianUser = await prisma.user.create({
      data: {
        username: 'technician-search-test',
        email: 'technician-search-test@example.com',
        name: 'Technician User',
        role: 'Technician',
        isActive: true,
      },
    });

    // Get auth tokens
    const engineerRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'engineer-search-test@example.com', password: 'Test123!' });
    engineerToken = engineerRes.body.token;

    const adminRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin-search-test@example.com', password: 'Test123!' });
    adminToken = adminRes.body.token;

    const technicianRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'technician-search-test@example.com', password: 'Test123!' });
    technicianToken = technicianRes.body.token;

    // Create test components
    testComponents = await Promise.all([
      prisma.component.create({
        data: {
          sku: 'COMP-SEARCH-001',
          name: 'Search Test Component 1',
          category: 'Material',
          currentStock: 100,
          createdBy: adminUser.username,
        },
      }),
      prisma.component.create({
        data: {
          sku: 'COMP-SEARCH-002',
          name: 'Search Test Component 2',
          category: 'Material',
          currentStock: 100,
          createdBy: adminUser.username,
        },
      }),
      prisma.component.create({
        data: {
          sku: 'COMP-SEARCH-003',
          name: 'Search Test Component 3',
          category: 'Enclosure',
          currentStock: 100,
          createdBy: adminUser.username,
        },
      }),
    ]);

    // Create test workflow
    testWorkflow = await prisma.workflow.create({
      data: {
        name: 'Search Test Workflow',
        description: 'Test workflow for search',
        productLine: 'Respiration',
        steps: [
          { name: 'Step 1', type: 'Assembly' },
          { name: 'Step 2', type: 'Testing' },
          { name: 'Step 3', type: 'QC' },
        ],
        status: 'Published',
        createdBy: adminUser.username,
        updatedBy: adminUser.username,
      },
    });

    // Create test straps with various component combinations
    const strapsData = [
      {
        uid: 'SEARCH-TEST-001',
        components: [
          { componentId: testComponents[0].id, quantity: 1 },
          { componentId: testComponents[1].id, quantity: 2 },
        ],
        status: StrapStatus.InProgress,
      },
      {
        uid: 'SEARCH-TEST-002',
        components: [
          { componentId: testComponents[0].id, quantity: 1 },
        ],
        status: StrapStatus.Complete,
      },
      {
        uid: 'SEARCH-TEST-003',
        components: [
          { componentId: testComponents[1].id, quantity: 1 },
          { componentId: testComponents[2].id, quantity: 1 },
        ],
        status: StrapStatus.Queued,
      },
      {
        uid: 'SEARCH-TEST-004',
        components: [
          { componentId: testComponents[0].id, quantity: 1 },
          { componentId: testComponents[1].id, quantity: 1 },
          { componentId: testComponents[2].id, quantity: 1 },
        ],
        status: StrapStatus.Complete,
      },
      {
        uid: 'SEARCH-TEST-005',
        components: [],
        status: StrapStatus.Scrapped,
      },
    ];

    for (const strapData of strapsData) {
      await prisma.strap.create({
        data: {
          uid: strapData.uid,
          workflowId: testWorkflow.id,
          workflowVersion: 1,
          workflowSnapshot: {
            name: testWorkflow.name,
            productLine: testWorkflow.productLine,
            steps: testWorkflow.steps,
          },
          components: strapData.components,
          status: strapData.status,
          size: 'M',
          createdBy: adminUser.username,
        },
      });
    }
  });

  afterEach(async () => {
    await cleanupDatabase();
  });

  describe('POST /api/v1/straps/search - Search Straps (AC #7)', () => {
    it('should return all straps when no filters applied', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [],
          statusFilters: [],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBe(5);
      expect(response.body.total).toBe(5);
    });

    it('should filter straps by single component', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [testComponents[0].id],
          statusFilters: [],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // SEARCH-TEST-001, SEARCH-TEST-002, SEARCH-TEST-004 have component 1
      expect(response.body.data.length).toBe(3);
      expect(response.body.data.every((s: any) =>
        s.components.some((c: any) => c.componentId === testComponents[0].id)
      )).toBe(true);
    });

    it('should filter straps by multiple components (AND logic)', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [testComponents[0].id, testComponents[1].id],
          statusFilters: [],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // SEARCH-TEST-001 and SEARCH-TEST-004 have both components 1 and 2
      expect(response.body.data.length).toBe(2);
    });

    it('should filter straps by status', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [],
          statusFilters: ['Complete'],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // SEARCH-TEST-002 and SEARCH-TEST-004 are Complete
      expect(response.body.data.length).toBe(2);
      expect(response.body.data.every((s: any) => s.status === 'Complete')).toBe(true);
    });

    it('should filter by multiple statuses (OR logic)', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [],
          statusFilters: ['Complete', 'InProgress'],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBe(3);
      expect(response.body.data.every((s: any) =>
        ['Complete', 'InProgress'].includes(s.status)
      )).toBe(true);
    });

    it('should combine component and status filters', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [testComponents[0].id],
          statusFilters: ['Complete'],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // Only SEARCH-TEST-002 and SEARCH-TEST-004 are Complete with component 1
      expect(response.body.data.length).toBe(2);
    });

    it('should return workflow and component details in results', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [testComponents[0].id],
          statusFilters: ['InProgress'],
          limit: 1,
        });

      expect(response.status).toBe(200);
      const result = response.body.data[0];

      // Verify workflow info
      expect(result.workflowName).toBe('Search Test Workflow');
      expect(result.productLine).toBe('Respiration');
      expect(result.totalSteps).toBe(3);

      // Verify component details
      expect(result.components.length).toBeGreaterThan(0);
      expect(result.components[0]).toHaveProperty('componentName');
      expect(result.components[0]).toHaveProperty('componentSku');
    });

    it('should paginate results correctly', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [],
          statusFilters: [],
          limit: 2,
          offset: 0,
        });

      expect(response.status).toBe(200);
      expect(response.body.data.length).toBe(2);
      expect(response.body.limit).toBe(2);
      expect(response.body.offset).toBe(0);
      expect(response.body.total).toBe(5);

      // Get second page
      const response2 = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [],
          statusFilters: [],
          limit: 2,
          offset: 2,
        });

      expect(response2.status).toBe(200);
      expect(response2.body.data.length).toBe(2);
      expect(response2.body.offset).toBe(2);
    });

    it('should return empty results when no straps match', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [testComponents[0].id, testComponents[1].id, testComponents[2].id],
          statusFilters: ['Scrapped'],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.length).toBe(0);
      expect(response.body.total).toBe(0);
    });

    it('should reject request with invalid component IDs', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: ['invalid-uuid-format'],
          statusFilters: [],
        });

      expect(response.status).toBe(400);
    });

    it('should reject request with non-existent component IDs', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: ['00000000-0000-0000-0000-000000000000'],
          statusFilters: [],
        });

      expect(response.status).toBe(400);
      // Error message is in response.body.error.message
      expect(response.body.error?.message || response.body.message).toContain('invalid');
    });

    it('should allow Admin role access', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          componentFilters: [],
          statusFilters: [],
        });

      expect(response.status).toBe(200);
    });

    it('should allow Technician role access', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${technicianToken}`)
        .send({
          componentFilters: [],
          statusFilters: [],
        });

      expect(response.status).toBe(200);
    });

    it('should reject unauthenticated requests', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .send({
          componentFilters: [],
          statusFilters: [],
        });

      expect(response.status).toBe(401);
    });

    it('should validate limit bounds', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [],
          statusFilters: [],
          limit: 500, // Exceeds max of 100
        });

      expect(response.status).toBe(400);
    });

    it('should use default limit when not specified', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [],
          statusFilters: [],
        });

      expect(response.status).toBe(200);
      expect(response.body.limit).toBe(50); // Default limit
    });
  });

  describe('POST /api/v1/straps/search/export - CSV Export (AC #4)', () => {
    it('should export search results as CSV', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search/export')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [],
          statusFilters: [],
        });

      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toContain('text/csv');
      expect(response.headers['content-disposition']).toContain('attachment');
      expect(response.headers['content-disposition']).toContain('strap-search-export.csv');

      // Verify CSV format
      const csvLines = response.text.split('\n');
      expect(csvLines.length).toBeGreaterThan(1); // Header + data rows
      expect(csvLines[0]).toContain('UID');
      expect(csvLines[0]).toContain('Status');
      expect(csvLines[0]).toContain('Workflow Name');
    });

    it('should export filtered results', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search/export')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [testComponents[0].id],
          statusFilters: ['Complete'],
        });

      expect(response.status).toBe(200);

      // Verify filtered data in CSV
      const csvLines = response.text.split('\n');
      // Header + 2 Complete straps with component 0
      expect(csvLines.length).toBe(3);
    });

    it('should include component details in CSV', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search/export')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [],
          statusFilters: ['InProgress'],
        });

      expect(response.status).toBe(200);

      // Check that component names are in the CSV
      expect(response.text).toContain('Search Test Component');
    });

    it('should return empty CSV for no results', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search/export')
        .set('Authorization', `Bearer ${engineerToken}`)
        .send({
          componentFilters: [testComponents[0].id, testComponents[1].id, testComponents[2].id],
          statusFilters: ['Scrapped'],
        });

      expect(response.status).toBe(200);

      const csvLines = response.text.split('\n');
      expect(csvLines.length).toBe(1); // Only header
    });

    it('should reject unauthenticated export requests', async () => {
      const response = await request(app)
        .post('/api/v1/straps/search/export')
        .send({
          componentFilters: [],
          statusFilters: [],
        });

      expect(response.status).toBe(401);
    });
  });
});
