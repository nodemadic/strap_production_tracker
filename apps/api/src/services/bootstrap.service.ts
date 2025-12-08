/**
 * Bootstrap Service
 * Story 6.1: Serverless Deployment
 *
 * Handles initial application setup for empty databases:
 * - First admin user creation (bootstrap)
 * - Demo/test data seeding (admin-only)
 *
 * Note: In Lambda environment, use Cognito for user management instead.
 * This service is primarily for local development.
 */

import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { UserRole, ComponentCategory, WorkflowStatus, SizeOption } from '@prisma/client';

const SALT_ROUNDS = 10;

// Lazy-load bcrypt to avoid bundling issues in Lambda
// In Lambda, users should be managed via Cognito, not local passwords
let bcryptModule: typeof import('bcrypt') | null = null;

async function getBcrypt(): Promise<typeof import('bcrypt')> {
  if (bcryptModule) return bcryptModule;

  // In Lambda environment, warn that this shouldn't be used
  if (process.env.AWS_LAMBDA_FUNCTION_NAME) {
    throw new AppError(
      'Password-based bootstrap is not available in Lambda. Use Cognito for user management.',
      400
    );
  }

  try {
    bcryptModule = await import('bcrypt');
    return bcryptModule;
  } catch (error) {
    throw new AppError('bcrypt module not available. This feature requires local environment.', 500);
  }
}

export interface BootstrapInput {
  email: string;
  password: string;
  name: string;
}

export interface SeedPreset {
  preset: 'minimal' | 'demo' | 'full';
}

export interface SeedResult {
  success: boolean;
  created: {
    users: number;
    components: number;
    workflows: number;
    productLines: number;
    pcbs: number;
    straps: number;
  };
}

/**
 * Check if the database is empty (no users exist)
 */
export async function isDatabaseEmpty(): Promise<boolean> {
  const userCount = await prisma.user.count();
  return userCount === 0;
}

/**
 * Get database statistics for empty state detection
 */
export async function getDatabaseStats(): Promise<{
  users: number;
  components: number;
  workflows: number;
  straps: number;
  productLines: number;
}> {
  const [users, components, workflows, straps, productLines] = await Promise.all([
    prisma.user.count(),
    prisma.component.count(),
    prisma.workflow.count(),
    prisma.strap.count(),
    prisma.productLine.count(),
  ]);

  return { users, components, workflows, straps, productLines };
}

/**
 * Bootstrap the first admin user
 * Only works when the database has zero users
 *
 * @param input - Admin user details (or reads from env vars if not provided)
 */
export async function bootstrapFirstAdmin(
  input?: Partial<BootstrapInput>
): Promise<{ success: boolean; userId: string; email: string }> {
  // Check if database already has users
  const isEmpty = await isDatabaseEmpty();
  if (!isEmpty) {
    throw new AppError('Database already has users. Bootstrap is only available for empty databases.', 409);
  }

  // Get credentials from input or environment variables
  const email = input?.email || process.env.BOOTSTRAP_ADMIN_EMAIL;
  const password = input?.password || process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const name = input?.name || 'Admin';

  if (!email || !password) {
    throw new AppError(
      'Admin email and password are required. Provide them in the request body or set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD environment variables.',
      400
    );
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new AppError('Invalid email format', 400);
  }

  // Validate password strength
  if (password.length < 8) {
    throw new AppError('Password must be at least 8 characters long', 400);
  }

  try {
    const bcrypt = await getBcrypt();
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role: UserRole.Admin,
        isActive: true,
        preferences: { theme: 'light', notifications: true },
      },
    });

    logger.info(`Bootstrap: First admin user created with email ${email}`);

    return {
      success: true,
      userId: user.id,
      email: user.email,
    };
  } catch (error: any) {
    logger.error('Bootstrap failed:', error);
    if (error.code === 'P2002') {
      throw new AppError('A user with this email already exists', 409);
    }
    throw new AppError('Failed to create admin user', 500);
  }
}

/**
 * Seed demo/test data (admin-only)
 * Creates sample data based on the preset level
 */
export async function seedDemoData(preset: 'minimal' | 'demo' | 'full' = 'demo'): Promise<SeedResult> {
  const result: SeedResult = {
    success: false,
    created: {
      users: 0,
      components: 0,
      workflows: 0,
      productLines: 0,
      pcbs: 0,
      straps: 0,
    },
  };

  try {
    // Get existing admin user (needed for createdBy fields)
    const adminUser = await prisma.user.findFirst({
      where: { role: UserRole.Admin },
    });

    if (!adminUser) {
      throw new AppError('No admin user found. Run bootstrap first.', 400);
    }

    // Seed based on preset level
    switch (preset) {
      case 'minimal':
        result.created = await seedMinimal(adminUser.id);
        break;
      case 'demo':
        result.created = await seedDemo(adminUser.id);
        break;
      case 'full':
        result.created = await seedFull(adminUser.id);
        break;
    }

    result.success = true;
    logger.info(`Seed completed with preset '${preset}':`, result.created);

    return result;
  } catch (error: any) {
    logger.error('Seed failed:', error);
    throw error;
  }
}

/**
 * Minimal seed - just enough to demonstrate the app
 */
async function seedMinimal(adminId: string): Promise<SeedResult['created']> {
  const created = {
    users: 0,
    components: 0,
    workflows: 0,
    productLines: 0,
    pcbs: 0,
    straps: 0,
  };

  // Create 1 additional user (technician)
  const bcrypt = await getBcrypt();
  const password = await bcrypt.hash('Password123!', SALT_ROUNDS);
  await prisma.user.create({
    data: {
      email: 'tech@demo.local',
      name: 'Demo Technician',
      passwordHash: password,
      role: UserRole.Technician,
      isActive: true,
    },
  });
  created.users = 1;

  // Create 1 product line
  const productLine = await prisma.productLine.create({
    data: {
      name: 'Standard',
      code: 'STD',
      sizeOption: SizeOption.STANDARD,
      availableSizes: ['S', 'M', 'L'],
      description: 'Standard product line',
      isActive: true,
      createdBy: adminId,
    },
  });
  created.productLines = 1;

  // Create 5 basic components
  const components = [
    { sku: 'ENC-001', name: 'Standard Enclosure', category: ComponentCategory.Enclosure },
    { sku: 'PCB-001', name: 'Main Board', category: ComponentCategory.PCB },
    { sku: 'FIB-001', name: 'Standard Fiber', category: ComponentCategory.Fiber },
    { sku: 'MAT-001', name: 'Adhesive', category: ComponentCategory.Material },
    { sku: 'MAT-002', name: 'Label', category: ComponentCategory.Material },
  ];

  for (const comp of components) {
    await prisma.component.create({
      data: {
        sku: comp.sku,
        name: comp.name,
        category: comp.category,
        currentStock: 100,
        reorderThreshold: 10,
        isActive: true,
        createdBy: adminId,
      },
    });
  }
  created.components = components.length;

  // Create 1 simple workflow
  await prisma.workflow.create({
    data: {
      name: 'Basic Assembly',
      version: 1,
      productLine: 'Standard',
      productLineId: productLine.id,
      status: WorkflowStatus.Published,
      isActive: true,
      isDefault: true,
      description: 'Basic assembly workflow for demo',
      sizeConfiguration: { option: 'STANDARD' },
      steps: [
        {
          id: 'step-1',
          name: 'Assembly',
          type: 'assembly',
          order: 1,
          requiredComponents: [],
          conditionalComponents: [],
        },
        {
          id: 'step-2',
          name: 'Testing',
          type: 'testing',
          order: 2,
          requiredComponents: [],
          conditionalComponents: [],
        },
        {
          id: 'step-3',
          name: 'QC',
          type: 'qc',
          order: 3,
          requiredComponents: [],
          conditionalComponents: [],
        },
      ],
      createdBy: adminId,
    },
  });
  created.workflows = 1;

  return created;
}

/**
 * Demo seed - realistic demo data
 */
async function seedDemo(adminId: string): Promise<SeedResult['created']> {
  // Start with minimal
  const created = await seedMinimal(adminId);

  const bcrypt = await getBcrypt();
  const password = await bcrypt.hash('Password123!', SALT_ROUNDS);

  // Add more users
  // Story 6.6.2: Create users individually (skipDuplicates not supported by SQLite)
  for (const userData of [
    {
      email: 'engineer@demo.local',
      name: 'Demo Engineer',
      passwordHash: password,
      role: UserRole.Engineer,
      isActive: true,
    },
    {
      email: 'orders@demo.local',
      name: 'Demo Order Manager',
      passwordHash: password,
      role: UserRole.OrderManagement,
      isActive: true,
    },
  ]) {
    try {
      await prisma.user.create({ data: userData });
    } catch (e: any) {
      // Ignore unique constraint violations (duplicate)
      if (!e.code?.includes('P2002')) throw e;
    }
  }
  created.users += 2;

  // Add more components
  const additionalComponents = [
    { sku: 'ENC-002', name: 'Premium Enclosure', category: ComponentCategory.Enclosure },
    { sku: 'PCB-002', name: 'Sensor Board', category: ComponentCategory.PCB },
    { sku: 'FIB-002', name: 'Premium Fiber', category: ComponentCategory.Fiber },
    { sku: 'MAT-003', name: 'Silicone Gel', category: ComponentCategory.Material },
    { sku: 'MAT-004', name: 'Packaging Box', category: ComponentCategory.Material },
  ];

  for (const comp of additionalComponents) {
    await prisma.component.create({
      data: {
        sku: comp.sku,
        name: comp.name,
        category: comp.category,
        currentStock: 50,
        reorderThreshold: 5,
        isActive: true,
        createdBy: adminId,
      },
    });
  }
  created.components += additionalComponents.length;

  return created;
}

/**
 * Full seed - complete data set matching development environment
 * This would call the full seed.ts logic
 */
async function seedFull(adminId: string): Promise<SeedResult['created']> {
  // For full seed, we'd ideally call the existing seed.ts functions
  // For now, extend demo with more data
  const created = await seedDemo(adminId);

  // Add more product lines
  // Story 6.6.2: Create product lines individually (skipDuplicates not supported by SQLite)
  for (const plData of [
    {
      name: 'Premium',
      code: 'PREM',
      sizeOption: SizeOption.STANDARD,
      availableSizes: ['S', 'M', 'L', 'XL'],
      description: 'Premium product line',
      isActive: true,
      createdBy: adminId,
    },
    {
      name: 'Industrial',
      code: 'IND',
      sizeOption: SizeOption.ONE_SIZE,
      description: 'Industrial product line',
      isActive: true,
      createdBy: adminId,
    },
  ]) {
    try {
      await prisma.productLine.create({ data: plData });
      created.productLines += 1;
    } catch (e: any) {
      // Ignore unique constraint violations (duplicate)
      if (!e.code?.includes('P2002')) throw e;
    }
  }

  return created;
}
