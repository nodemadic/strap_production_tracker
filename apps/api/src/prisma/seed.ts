/**
 * Database Seed Script
 * Story 1.2: Database Schema and Migration System
 *
 * Creates initial sample data for development and testing:
 * - 4 users (one per role)
 * - Sample components across all categories
 * - 3 workflows (one per product line)
 * - Sample PCBs with sequential serial numbers
 */

import { PrismaClient, UserRole, ComponentCategory, PCBStatus, TestStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const SALT_ROUNDS = 10;

/**
 * Hash password for seed users
 */
async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Seed Users
 */
async function seedUsers() {
  console.log('Seeding users...');

  const defaultPassword = await hashPassword('Password123!');

  const users = [
    {
      email: 'admin@straptracker.local',
      name: 'Admin User',
      passwordHash: defaultPassword,
      role: UserRole.Admin,
      isActive: true,
    },
    {
      email: 'engineer@straptracker.local',
      name: 'John Engineer',
      passwordHash: defaultPassword,
      role: UserRole.Engineer,
      isActive: true,
    },
    {
      email: 'tech@straptracker.local',
      name: 'Sarah Technician',
      passwordHash: defaultPassword,
      role: UserRole.Technician,
      isActive: true,
    },
    {
      email: 'ordermgmt@straptracker.local',
      name: 'Mike OrderMgmt',
      passwordHash: defaultPassword,
      role: UserRole.OrderManagement,
      isActive: true,
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: user,
    });
  }

  console.log(`✓ Created ${users.length} users`);
}

/**
 * Seed Components
 */
async function seedComponents() {
  console.log('Seeding components...');

  const components = [
    // Enclosures
    {
      sku: 'ENC-RESP-001',
      name: 'Respiration Enclosure - Standard',
      category: ComponentCategory.Enclosure,
      description: 'Standard aluminum enclosure for respiration straps',
      currentStock: 150,
      reorderThreshold: 30,
      unitCost: 12.50,
      isActive: true,
    },
    {
      sku: 'ENC-BLAST-001',
      name: 'Blast Enclosure - Heavy Duty',
      category: ComponentCategory.Enclosure,
      description: 'Reinforced enclosure for blast monitoring',
      currentStock: 80,
      reorderThreshold: 20,
      unitCost: 18.75,
      isActive: true,
    },
    {
      sku: 'ENC-INT-001',
      name: 'Internal Enclosure - Compact',
      category: ComponentCategory.Enclosure,
      description: 'Compact enclosure for internal sensors',
      currentStock: 200,
      reorderThreshold: 40,
      unitCost: 10.00,
      isActive: true,
    },

    // PCB Components
    {
      sku: 'PCB-MAIN-V2',
      name: 'Main Controller PCB v2.0',
      category: ComponentCategory.PCB,
      description: 'Primary controller PCB with sensor interfaces',
      currentStock: 100,
      reorderThreshold: 25,
      unitCost: 45.00,
      isActive: true,
    },

    // Fibers
    {
      sku: 'FIB-SINGLE-10M',
      name: 'Single Mode Fiber - 10m',
      category: ComponentCategory.Fiber,
      description: '10 meter single mode fiber optic cable',
      currentStock: 500,
      reorderThreshold: 100,
      unitCost: 8.50,
      isActive: true,
    },
    {
      sku: 'FIB-SINGLE-20M',
      name: 'Single Mode Fiber - 20m',
      category: ComponentCategory.Fiber,
      description: '20 meter single mode fiber optic cable',
      currentStock: 300,
      reorderThreshold: 75,
      unitCost: 15.00,
      isActive: true,
    },
    {
      sku: 'FIB-MULTI-10M',
      name: 'Multi Mode Fiber - 10m',
      category: ComponentCategory.Fiber,
      description: '10 meter multi mode fiber optic cable',
      currentStock: 250,
      reorderThreshold: 50,
      unitCost: 12.00,
      isActive: true,
    },

    // Materials
    {
      sku: 'MAT-ADHESIVE-001',
      name: 'Industrial Adhesive',
      category: ComponentCategory.Material,
      description: 'High-strength adhesive for component bonding',
      currentStock: 50,
      reorderThreshold: 10,
      unitCost: 22.00,
      isActive: true,
    },
    {
      sku: 'MAT-EPOXY-001',
      name: 'Fiber Optic Epoxy',
      category: ComponentCategory.Material,
      description: 'Specialized epoxy for fiber optic connections',
      currentStock: 40,
      reorderThreshold: 10,
      unitCost: 35.00,
      isActive: true,
    },
    {
      sku: 'MAT-COATING-001',
      name: 'Protective Coating Spray',
      category: ComponentCategory.Material,
      description: 'Water-resistant protective coating',
      currentStock: 60,
      reorderThreshold: 15,
      unitCost: 18.50,
      isActive: true,
    },

    // Other components
    {
      sku: 'CONN-USB-C',
      name: 'USB-C Connector',
      category: ComponentCategory.Other,
      description: 'USB-C data/power connector',
      currentStock: 300,
      reorderThreshold: 50,
      unitCost: 3.25,
      isActive: true,
    },
    {
      sku: 'CONN-FIBER-LC',
      name: 'LC Fiber Connector',
      category: ComponentCategory.Other,
      description: 'LC type fiber optic connector',
      currentStock: 400,
      reorderThreshold: 80,
      unitCost: 2.50,
      isActive: true,
    },
    {
      sku: 'SEAL-RUBBER-001',
      name: 'Rubber Seal Kit',
      category: ComponentCategory.Other,
      description: 'Waterproof rubber seal kit',
      currentStock: 120,
      reorderThreshold: 30,
      unitCost: 5.00,
      isActive: true,
    },
  ];

  for (const component of components) {
    await prisma.component.upsert({
      where: { sku: component.sku },
      update: {},
      create: component,
    });
  }

  console.log(`✓ Created ${components.length} components`);
}

/**
 * Seed Workflows
 */
async function seedWorkflows() {
  console.log('Seeding workflows...');

  const workflows = [
    {
      name: 'Respiration Strap Production',
      version: 1,
      productLine: 'Respiration',
      description: 'Standard workflow for respiration monitoring straps',
      isActive: true,
      isDefault: true,
      steps: [
        {
          stepNumber: 1,
          name: 'PCB Assignment',
          description: 'Assign and flash PCB with firmware',
          requiredRole: 'Technician',
          estimatedDuration: 300,
        },
        {
          stepNumber: 2,
          name: 'Fiber Installation',
          description: 'Install fiber optic sensors',
          requiredRole: 'Technician',
          estimatedDuration: 600,
        },
        {
          stepNumber: 3,
          name: 'Enclosure Assembly',
          description: 'Assemble enclosure and seal',
          requiredRole: 'Technician',
          estimatedDuration: 450,
        },
        {
          stepNumber: 4,
          name: 'Initial Testing',
          description: 'Run diagnostic tests',
          requiredRole: 'Engineer',
          estimatedDuration: 300,
        },
        {
          stepNumber: 5,
          name: 'QA Inspection',
          description: 'Quality assurance inspection',
          requiredRole: 'Engineer',
          estimatedDuration: 240,
        },
        {
          stepNumber: 6,
          name: 'Final Packaging',
          description: 'Package for delivery',
          requiredRole: 'Technician',
          estimatedDuration: 180,
        },
      ],
    },
    {
      name: 'Blast Strap Production',
      version: 1,
      productLine: 'Blast',
      description: 'Workflow for blast monitoring straps',
      isActive: true,
      isDefault: true,
      steps: [
        {
          stepNumber: 1,
          name: 'PCB Assignment',
          description: 'Assign and flash PCB with blast firmware',
          requiredRole: 'Engineer',
          estimatedDuration: 360,
        },
        {
          stepNumber: 2,
          name: 'Sensor Calibration',
          description: 'Calibrate blast sensors',
          requiredRole: 'Engineer',
          estimatedDuration: 900,
        },
        {
          stepNumber: 3,
          name: 'Reinforced Assembly',
          description: 'Assemble with reinforced components',
          requiredRole: 'Technician',
          estimatedDuration: 720,
        },
        {
          stepNumber: 4,
          name: 'Stress Testing',
          description: 'Run stress and impact tests',
          requiredRole: 'Engineer',
          estimatedDuration: 600,
        },
        {
          stepNumber: 5,
          name: 'QA Certification',
          description: 'Quality certification for blast monitoring',
          requiredRole: 'Engineer',
          estimatedDuration: 480,
        },
        {
          stepNumber: 6,
          name: 'Packaging',
          description: 'Package with protective materials',
          requiredRole: 'Technician',
          estimatedDuration: 240,
        },
      ],
    },
    {
      name: 'Internal Sensor Production',
      version: 1,
      productLine: 'Internal',
      description: 'Workflow for internal sensor assemblies',
      isActive: true,
      isDefault: true,
      steps: [
        {
          stepNumber: 1,
          name: 'PCB Assignment',
          description: 'Assign compact PCB',
          requiredRole: 'Technician',
          estimatedDuration: 240,
        },
        {
          stepNumber: 2,
          name: 'Miniature Assembly',
          description: 'Assemble compact components',
          requiredRole: 'Technician',
          estimatedDuration: 540,
        },
        {
          stepNumber: 3,
          name: 'Sealing',
          description: 'Apply protective sealing',
          requiredRole: 'Technician',
          estimatedDuration: 360,
        },
        {
          stepNumber: 4,
          name: 'Testing',
          description: 'Run compact sensor tests',
          requiredRole: 'Engineer',
          estimatedDuration: 300,
        },
        {
          stepNumber: 5,
          name: 'QA Check',
          description: 'Quality check',
          requiredRole: 'Engineer',
          estimatedDuration: 180,
        },
      ],
    },
  ];

  for (const workflow of workflows) {
    await prisma.workflow.upsert({
      where: {
        name_version: {
          name: workflow.name,
          version: workflow.version
        }
      },
      update: {},
      create: workflow,
    });
  }

  console.log(`✓ Created ${workflows.length} workflows`);
}

/**
 * Seed PCBs
 */
async function seedPCBs() {
  console.log('Seeding PCBs...');

  // Get the PCB component
  const pcbComponent = await prisma.component.findFirst({
    where: { category: ComponentCategory.PCB },
  });

  if (!pcbComponent) {
    console.log('⚠ No PCB component found, skipping PCB seeding');
    return;
  }

  const pcbs = [
    { serialNumber: '000001', status: PCBStatus.Available, testStatus: TestStatus.Pass },
    { serialNumber: '000002', status: PCBStatus.Available, testStatus: TestStatus.Pass },
    { serialNumber: '000003', status: PCBStatus.Available, testStatus: TestStatus.Pass },
    { serialNumber: '000004', status: PCBStatus.Available, testStatus: TestStatus.Pass },
    { serialNumber: '000005', status: PCBStatus.Flashed, testStatus: TestStatus.Pass },
    { serialNumber: '000006', status: PCBStatus.Flashed, testStatus: TestStatus.Pass },
    { serialNumber: '000007', status: PCBStatus.Unflashed, testStatus: TestStatus.Pending },
    { serialNumber: '000008', status: PCBStatus.Unflashed, testStatus: TestStatus.Pending },
    { serialNumber: '000009', status: PCBStatus.Available, testStatus: TestStatus.Pass },
    { serialNumber: '000010', status: PCBStatus.Available, testStatus: TestStatus.Pass },
  ];

  for (const pcb of pcbs) {
    await prisma.pCB.upsert({
      where: { serialNumber: pcb.serialNumber },
      update: {},
      create: {
        serialNumber: pcb.serialNumber,
        componentId: pcbComponent.id,
        status: pcb.status,
        testStatus: pcb.testStatus,
        history: [],
      },
    });
  }

  console.log(`✓ Created ${pcbs.length} PCBs`);
}

/**
 * Main seed function
 */
async function main() {
  console.log('Starting database seed...\n');

  try {
    await seedUsers();
    await seedComponents();
    await seedWorkflows();
    await seedPCBs();

    console.log('\n✅ Database seeding completed successfully!');
    console.log('\nDefault user credentials:');
    console.log('  Email: admin@straptracker.local');
    console.log('  Password: Password123!');
    console.log('\n  (Same password for all seed users)');
  } catch (error) {
    console.error('❌ Error during seeding:', error);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
