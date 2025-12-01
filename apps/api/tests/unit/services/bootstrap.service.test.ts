/**
 * Bootstrap Service Tests
 * Story 6.1: Serverless Deployment - Bootstrap and Seeding
 */

import { prisma } from '../../../src/utils/prisma';
import {
  isDatabaseEmpty,
  getDatabaseStats,
  bootstrapFirstAdmin,
  seedDemoData,
} from '../../../src/services/bootstrap.service';

// Mock prisma
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    user: {
      count: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
    },
    component: {
      count: jest.fn(),
      create: jest.fn(),
    },
    workflow: {
      count: jest.fn(),
      create: jest.fn(),
    },
    strap: {
      count: jest.fn(),
    },
    productLine: {
      count: jest.fn(),
      create: jest.fn(),
      createMany: jest.fn(),
    },
  },
}));

// Mock bcrypt
jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashedPassword123'),
}));

describe('Bootstrap Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('isDatabaseEmpty', () => {
    it('returns true when no users exist', async () => {
      (prisma.user.count as jest.Mock).mockResolvedValue(0);

      const result = await isDatabaseEmpty();

      expect(result).toBe(true);
      expect(prisma.user.count).toHaveBeenCalled();
    });

    it('returns false when users exist', async () => {
      (prisma.user.count as jest.Mock).mockResolvedValue(5);

      const result = await isDatabaseEmpty();

      expect(result).toBe(false);
    });
  });

  describe('getDatabaseStats', () => {
    it('returns counts for all entity types', async () => {
      (prisma.user.count as jest.Mock).mockResolvedValue(2);
      (prisma.component.count as jest.Mock).mockResolvedValue(10);
      (prisma.workflow.count as jest.Mock).mockResolvedValue(3);
      (prisma.strap.count as jest.Mock).mockResolvedValue(50);
      (prisma.productLine.count as jest.Mock).mockResolvedValue(2);

      const result = await getDatabaseStats();

      expect(result).toEqual({
        users: 2,
        components: 10,
        workflows: 3,
        straps: 50,
        productLines: 2,
      });
    });
  });

  describe('bootstrapFirstAdmin', () => {
    it('creates admin user when database is empty', async () => {
      (prisma.user.count as jest.Mock).mockResolvedValue(0);
      (prisma.user.create as jest.Mock).mockResolvedValue({
        id: 'test-user-id',
        email: 'admin@test.com',
        name: 'Test Admin',
        role: 'Admin',
      });

      const result = await bootstrapFirstAdmin({
        email: 'admin@test.com',
        password: 'SecurePassword123!',
        name: 'Test Admin',
      });

      expect(result.success).toBe(true);
      expect(result.email).toBe('admin@test.com');
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: 'admin@test.com',
          name: 'Test Admin',
          role: 'Admin',
          isActive: true,
        }),
      });
    });

    it('throws error when database has existing users', async () => {
      (prisma.user.count as jest.Mock).mockResolvedValue(1);

      await expect(
        bootstrapFirstAdmin({
          email: 'admin@test.com',
          password: 'SecurePassword123!',
        })
      ).rejects.toThrow('Database already has users');
    });

    it('throws error when email is invalid', async () => {
      (prisma.user.count as jest.Mock).mockResolvedValue(0);

      await expect(
        bootstrapFirstAdmin({
          email: 'invalid-email',
          password: 'SecurePassword123!',
        })
      ).rejects.toThrow('Invalid email format');
    });

    it('throws error when password is too short', async () => {
      (prisma.user.count as jest.Mock).mockResolvedValue(0);

      await expect(
        bootstrapFirstAdmin({
          email: 'admin@test.com',
          password: 'short',
        })
      ).rejects.toThrow('Password must be at least 8 characters');
    });
  });

  describe('seedDemoData', () => {
    beforeEach(() => {
      // Mock admin user exists
      (prisma.user.findFirst as jest.Mock).mockResolvedValue({
        id: 'admin-id',
        email: 'admin@test.com',
        role: 'Admin',
      });
      (prisma.user.create as jest.Mock).mockResolvedValue({ id: 'new-user-id' });
      (prisma.user.createMany as jest.Mock).mockResolvedValue({ count: 2 });
      (prisma.component.create as jest.Mock).mockResolvedValue({ id: 'comp-id' });
      (prisma.workflow.create as jest.Mock).mockResolvedValue({ id: 'workflow-id' });
      (prisma.productLine.create as jest.Mock).mockResolvedValue({ id: 'pl-id' });
      (prisma.productLine.createMany as jest.Mock).mockResolvedValue({ count: 2 });
    });

    it('seeds minimal data successfully', async () => {
      const result = await seedDemoData('minimal');

      expect(result.success).toBe(true);
      expect(result.created.users).toBeGreaterThan(0);
      expect(result.created.components).toBeGreaterThan(0);
      expect(result.created.workflows).toBeGreaterThan(0);
    });

    it('seeds demo data successfully', async () => {
      const result = await seedDemoData('demo');

      expect(result.success).toBe(true);
    });

    it('throws error when no admin user exists', async () => {
      (prisma.user.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(seedDemoData('demo')).rejects.toThrow('No admin user found');
    });
  });
});
