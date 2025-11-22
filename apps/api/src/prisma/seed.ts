/**
 * Database Seed Script
 * Story 1.2: Database Schema and Migration System
 *
 * Creates initial sample data for development and testing:
 * - 4 users (one per role)
 * - Sample components across all categories (enclosures, PCBs, fibers, materials)
 * - 3 workflows (Respiration, Blast, Internal Concept) - all Published
 * - 10 sample PCBs with sequential serial numbers
 * - 40+ straps: Respiration (10 in production + 20 completed), Blast (1 in production), Internal (1 in production)
 * - 6 standing inventory items (Respiration S/M/L, Blast total, Internal M/L)
 */

import { PrismaClient, UserRole, ComponentCategory, PCBStatus, TestStatus, StrapStatus, StrapPriority, WorkflowStatus, TrackingMode } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { getWorkflowDefinitions } from './seed-workflows';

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
      sku: 'ENC-R505-V202',
      name: 'R5.05 Enc V2.02',
      category: ComponentCategory.Enclosure,
      description: 'Standard R5.05 enclosure version 2.02',
      currentStock: 150,
      reorderThreshold: 30,
      unitCost: 12.50,
      isActive: true,
    },
    {
      sku: 'ENC-R505-BLAST-V202',
      name: 'R5.05 Enc Blast V2.02',
      category: ComponentCategory.Enclosure,
      description: 'R5.05 blast enclosure version 2.02',
      currentStock: 80,
      reorderThreshold: 20,
      unitCost: 18.75,
      isActive: true,
    },
    {
      sku: 'ENC-RT01-INTERNAL',
      name: 'RT.01 Internal Concept',
      category: ComponentCategory.Enclosure,
      description: 'RT.01 internal concept enclosure',
      currentStock: 100,
      reorderThreshold: 25,
      unitCost: 10.00,
      isActive: true,
    },

    // PCB Components
    {
      sku: 'PCB-R504',
      name: 'R5.04',
      category: ComponentCategory.PCB,
      description: 'R5.04 PCB',
      currentStock: 50,
      reorderThreshold: 15,
      unitCost: 45.00,
      isActive: true,
    },
    {
      sku: 'PCB-R505',
      name: 'R5.05',
      category: ComponentCategory.PCB,
      description: 'R5.05 PCB',
      currentStock: 100,
      reorderThreshold: 25,
      unitCost: 45.00,
      isActive: true,
    },
    {
      sku: 'PCB-R506',
      name: 'R5.06',
      category: ComponentCategory.PCB,
      description: 'R5.06 PCB',
      currentStock: 75,
      reorderThreshold: 20,
      unitCost: 45.00,
      isActive: true,
    },
    {
      sku: 'PCB-R5M01',
      name: 'R5M.01',
      category: ComponentCategory.PCB,
      description: 'R5M.01 PCB',
      currentStock: 60,
      reorderThreshold: 15,
      unitCost: 48.00,
      isActive: true,
    },
    {
      sku: 'PCB-RT01',
      name: 'RT.01',
      category: ComponentCategory.PCB,
      description: 'RT.01 PCB',
      currentStock: 80,
      reorderThreshold: 20,
      unitCost: 42.00,
      isActive: true,
    },
    {
      sku: 'PCB-R801',
      name: 'R8.01',
      category: ComponentCategory.PCB,
      description: 'R8.01 PCB',
      currentStock: 40,
      reorderThreshold: 10,
      unitCost: 50.00,
      isActive: true,
    },
    {
      sku: 'PCB-CS01',
      name: 'CS.01',
      category: ComponentCategory.PCB,
      description: 'CS.01 PCB',
      currentStock: 30,
      reorderThreshold: 10,
      unitCost: 46.00,
      isActive: true,
    },
    {
      sku: 'PCB-B4D',
      name: 'B4d',
      category: ComponentCategory.PCB,
      description: 'B4d PCB',
      currentStock: 25,
      reorderThreshold: 8,
      unitCost: 44.00,
      isActive: true,
    },
    {
      sku: 'PCB-B501',
      name: 'B5.01',
      category: ComponentCategory.PCB,
      description: 'B5.01 PCB',
      currentStock: 55,
      reorderThreshold: 15,
      unitCost: 47.00,
      isActive: true,
    },

    // Fibers
    {
      sku: 'FIB-CRYS-18MM',
      name: 'Crystaltec (1.8mm)',
      category: ComponentCategory.Fiber,
      description: 'Crystaltec fiber optic cable 1.8mm diameter',
      currentStock: 500,
      reorderThreshold: 100,
      unitCost: 8.50,
      isActive: true,
    },
    {
      sku: 'FIB-CRYS-16MM',
      name: 'Crystaltec (1.6mm)',
      category: ComponentCategory.Fiber,
      description: 'Crystaltec fiber optic cable 1.6mm diameter',
      currentStock: 600,
      reorderThreshold: 120,
      unitCost: 7.80,
      isActive: true,
    },
    {
      sku: 'FIB-FRANPLAST',
      name: 'Franplast',
      category: ComponentCategory.Fiber,
      description: 'Franplast fiber optic cable',
      currentStock: 400,
      reorderThreshold: 80,
      unitCost: 9.20,
      isActive: true,
    },
    {
      sku: 'FIB-CLEARFLEX',
      name: 'Clearflex',
      category: ComponentCategory.Fiber,
      description: 'Clearflex fiber optic cable',
      currentStock: 350,
      reorderThreshold: 70,
      unitCost: 8.00,
      isActive: true,
    },

    // Materials
    {
      sku: 'MAT-STRAP-SMALL',
      name: 'Small Chest Strap',
      category: ComponentCategory.Material,
      description: 'Small size chest strap material',
      currentStock: 200,
      reorderThreshold: 40,
      unitCost: 15.00,
      isActive: true,
    },
    {
      sku: 'MAT-STRAP-MEDIUM',
      name: 'Medium Chest Strap',
      category: ComponentCategory.Material,
      description: 'Medium size chest strap material',
      currentStock: 300,
      reorderThreshold: 60,
      unitCost: 15.00,
      isActive: true,
    },
    {
      sku: 'MAT-STRAP-LARGE',
      name: 'Large Chest Strap',
      category: ComponentCategory.Material,
      description: 'Large size chest strap material',
      currentStock: 200,
      reorderThreshold: 40,
      unitCost: 15.00,
      isActive: true,
    },
    {
      sku: 'MAT-ELASTOSIL-FX10',
      name: 'Elastosil FX10',
      category: ComponentCategory.Material,
      description: 'Elastosil FX10 molding silicone',
      currentStock: 5000,
      reorderThreshold: 1000,
      unitCost: 0.50,
      isActive: true,
    },
    {
      sku: 'MAT-SS3006SF',
      name: 'SS-3006SF',
      category: ComponentCategory.Material,
      description: 'SS-3006SF adhesive',
      currentStock: 800,
      reorderThreshold: 150,
      unitCost: 1.20,
      isActive: true,
    },
    {
      sku: 'MAT-EPOXY-IR-BLOCK',
      name: 'IR blocking epoxy',
      category: ComponentCategory.Material,
      description: 'Infrared blocking epoxy for optical applications',
      currentStock: 300,
      reorderThreshold: 60,
      unitCost: 35.00,
      isActive: true,
    },
    {
      sku: 'MAT-EPOXY-TRANS',
      name: 'transparent epoxy',
      category: ComponentCategory.Material,
      description: 'Transparent epoxy for optical applications',
      currentStock: 350,
      reorderThreshold: 70,
      unitCost: 28.00,
      isActive: true,
    },
    {
      sku: 'MAT-EPOXY-TOA',
      name: 'TOA optical epoxy',
      category: ComponentCategory.Material,
      description: 'TOA optical epoxy for fiber connections',
      currentStock: 400,
      reorderThreshold: 80,
      unitCost: 32.00,
      isActive: true,
    },

    // Other components
    {
      sku: 'PART-USBC-COVER',
      name: 'USB-C port cover',
      category: ComponentCategory.Other,
      description: 'USB-C port protective cover',
      currentStock: 300,
      reorderThreshold: 60,
      unitCost: 1.50,
      isActive: true,
    },
    {
      sku: 'PART-USBC-PLUG',
      name: 'USB-C port plug',
      category: ComponentCategory.Other,
      description: 'USB-C port plug',
      currentStock: 280,
      reorderThreshold: 55,
      unitCost: 1.80,
      isActive: true,
    },
    {
      sku: 'PART-STRAP-CLAMP',
      name: 'Strap end clamp',
      category: ComponentCategory.Other,
      description: 'Strap end clamping component',
      currentStock: 400,
      reorderThreshold: 80,
      unitCost: 2.25,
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

  // Get the engineer user to set as creator
  const engineer = await prisma.user.findUnique({
    where: { email: 'engineer@straptracker.local' },
  });

  if (!engineer) {
    console.log('⚠ Engineer user not found, skipping workflow seeding');
    return;
  }

  // Get all components for ID lookup
  const componentMap = new Map();
  const allComponents = await prisma.component.findMany();
  allComponents.forEach(comp => {
    componentMap.set(comp.sku, comp.id);
  });

  const workflows = getWorkflowDefinitions(componentMap);

  for (const workflow of workflows) {
    await prisma.workflow.upsert({
      where: {
        name_version: {
          name: workflow.name,
          version: workflow.version
        }
      },
      update: {
        status: WorkflowStatus.Published, // Update existing workflows to Published status
      },
      create: {
        ...workflow,
        status: WorkflowStatus.Published, // Set workflows as Published so they appear on Production page
        createdBy: engineer.id,
        updatedBy: engineer.id,
      },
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
 * Helper function to pre-allocate components for a workflow
 * Matches the logic in strap-creation.service.ts
 */
function preAllocateComponents(workflow: any): any[] {
  const steps = workflow.steps || [];
  if (steps.length === 0) {
    return [];
  }

  const componentMap = new Map<string, any>();

  // Aggregate components from all steps
  for (const step of steps) {
    for (const req of step.requiredComponents || []) {
      // Skip PCB components (they are assigned later)
      if (req.componentId && !req.componentId.toLowerCase().includes('pcb')) {
        if (componentMap.has(req.componentId)) {
          // If component already exists, sum the quantities
          const existing = componentMap.get(req.componentId)!;
          existing.quantity = (typeof existing.quantity === 'number' ? existing.quantity : 0) +
                              (typeof req.quantity === 'number' ? req.quantity : 0);
        } else {
          // Add new component
          componentMap.set(req.componentId, {
            componentId: req.componentId,
            quantity: req.quantity,
            consumedAt: null,
          });
        }
      }
    }
  }

  return Array.from(componentMap.values());
}

/**
 * Seed Straps
 */
async function seedStraps() {
  console.log('Seeding straps...');

  // Get workflows
  const respirationWorkflow = await prisma.workflow.findFirst({
    where: { productLine: 'Respiration' },
  });

  const blastWorkflow = await prisma.workflow.findFirst({
    where: { productLine: 'Blast' },
  });

  const internalWorkflow = await prisma.workflow.findFirst({
    where: { productLine: 'Internal' },
  });

  if (!respirationWorkflow || !blastWorkflow || !internalWorkflow) {
    console.log('⚠ Workflows not found, skipping strap seeding');
    return;
  }

  // Pre-allocate components for each workflow
  const respirationComponents = preAllocateComponents(respirationWorkflow);
  const blastComponents = preAllocateComponents(blastWorkflow);
  const internalComponents = preAllocateComponents(internalWorkflow);

  console.log(`  - Respiration workflow: ${respirationComponents.length} components pre-allocated`);
  console.log(`  - Blast workflow: ${blastComponents.length} components pre-allocated`);
  console.log(`  - Internal workflow: ${internalComponents.length} components pre-allocated`);

  // Get PCBs for assignment (need more for additional straps)
  const availablePCBs = await prisma.pCB.findMany({
    where: {
      OR: [
        { status: PCBStatus.Available },
        { status: PCBStatus.Flashed }
      ]
    },
  });

  const straps = [];
  let strapCounter = 1;

  // Helper to generate next strap UID
  const getNextUID = (prefix: string) => {
    const num = strapCounter++;
    return `${prefix}-2024-${String(num).padStart(3, '0')}`;
  };

  // Respiration straps in production (10 straps, mixed sizes)
  const respirationInProduction = [
    {
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.Normal,
      currentStepIndex: 5,
      size: 'M',
      pcbId: availablePCBs[0]?.id,
      components: respirationComponents,
      startedAt: new Date('2024-01-16T08:00:00Z'),
    },
    {
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.High,
      currentStepIndex: 7,
      size: 'L',
      pcbId: availablePCBs[1]?.id,
      components: respirationComponents,
      startedAt: new Date('2024-01-16T09:30:00Z'),
    },
    {
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.Normal,
      currentStepIndex: 3,
      size: 'S',
      components: respirationComponents,
      startedAt: new Date('2024-01-16T10:00:00Z'),
    },
    {
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Testing,
      priority: StrapPriority.Normal,
      currentStepIndex: 7,
      size: 'M',
      pcbId: availablePCBs[2]?.id,
      components: respirationComponents,
      startedAt: new Date('2024-01-15T13:00:00Z'),
    },
    {
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Blocked,
      priority: StrapPriority.High,
      currentStepIndex: 4,
      size: 'L',
      components: respirationComponents,
      startedAt: new Date('2024-01-16T07:00:00Z'),
      productionNotes: 'Waiting for Elastosil FX10 restock',
    },
    {
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.Normal,
      currentStepIndex: 1,
      size: 'S',
      components: respirationComponents,
      startedAt: new Date('2024-01-16T11:00:00Z'),
    },
    {
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Queued,
      priority: StrapPriority.Normal,
      currentStepIndex: 0,
      size: 'M',
      components: respirationComponents,
    },
    {
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Queued,
      priority: StrapPriority.Normal,
      currentStepIndex: 0,
      size: 'L',
      components: respirationComponents,
    },
    {
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.Normal,
      currentStepIndex: 2,
      size: 'M',
      pcbId: availablePCBs[3]?.id,
      components: respirationComponents,
      startedAt: new Date('2024-01-16T12:00:00Z'),
    },
    {
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.High,
      currentStepIndex: 6,
      size: 'S',
      pcbId: availablePCBs[4]?.id,
      components: respirationComponents,
      startedAt: new Date('2024-01-16T08:30:00Z'),
    },
  ];

  straps.push(...respirationInProduction);

  // Get a technician user for completedBy field
  const technician = await prisma.user.findFirst({
    where: { role: UserRole.Technician },
  });

  // Respiration completed straps - Small (5 straps)
  for (let i = 0; i < 5; i++) {
    straps.push({
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Complete,
      priority: StrapPriority.Normal,
      currentStepIndex: 8,
      size: 'S',
      pcbId: availablePCBs[Math.min(5 + i, availablePCBs.length - 1)]?.id,
      components: respirationComponents,
      startedAt: new Date(`2024-01-${10 + i}T08:00:00Z`),
      completedAt: new Date(`2024-01-${10 + i}T16:00:00Z`),
      completedBy: technician?.id,
    });
  }

  // Respiration completed straps - Medium (8 straps)
  for (let i = 0; i < 8; i++) {
    straps.push({
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Complete,
      priority: StrapPriority.Normal,
      currentStepIndex: 8,
      size: 'M',
      components: respirationComponents,
      startedAt: new Date(`2024-01-${11 + Math.floor(i/2)}T09:00:00Z`),
      completedAt: new Date(`2024-01-${11 + Math.floor(i/2)}T17:00:00Z`),
      completedBy: technician?.id,
    });
  }

  // Respiration completed straps - Large (7 straps)
  for (let i = 0; i < 7; i++) {
    straps.push({
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Complete,
      priority: StrapPriority.Normal,
      currentStepIndex: 8,
      size: 'L',
      components: respirationComponents,
      startedAt: new Date(`2024-01-${12 + Math.floor(i/2)}T10:00:00Z`),
      completedAt: new Date(`2024-01-${12 + Math.floor(i/2)}T18:00:00Z`),
      completedBy: technician?.id,
    });
  }

  // Blast strap (1 in production) - one size fits all
  straps.push({
    uid: getNextUID('BLAST'),
    workflowId: blastWorkflow.id,
    workflowVersion: blastWorkflow.version,
    workflowSnapshot: blastWorkflow as any,
    status: StrapStatus.InProgress,
    priority: StrapPriority.Normal,
    currentStepIndex: 6,
    size: null, // Blast is one size fits all
    pcbId: availablePCBs[availablePCBs.length - 2]?.id,
    components: blastComponents,
    startedAt: new Date('2024-01-15T08:00:00Z'),
    productionNotes: 'UV cure in progress - estimated completion 14:00',
  });

  // Blast completed straps (3 completed - one size fits all)
  for (let i = 0; i < 3; i++) {
    const day = String(5 + i).padStart(2, '0');
    straps.push({
      uid: getNextUID('BLAST'),
      workflowId: blastWorkflow.id,
      workflowVersion: blastWorkflow.version,
      workflowSnapshot: blastWorkflow as any,
      status: StrapStatus.Complete,
      priority: StrapPriority.Normal,
      currentStepIndex: 10,
      size: null, // Blast is one size fits all
      components: blastComponents,
      startedAt: new Date(`2024-01-${day}T08:00:00Z`),
      completedAt: new Date(`2024-01-${day}T16:00:00Z`),
      completedBy: technician?.id,
    });
  }

  // Internal Concept strap (1 in production)
  straps.push({
    uid: getNextUID('INT'),
    workflowId: internalWorkflow.id,
    workflowVersion: internalWorkflow.version,
    workflowSnapshot: internalWorkflow as any,
    status: StrapStatus.InProgress,
    priority: StrapPriority.High,
    currentStepIndex: 3,
    size: 'L',
    pcbId: availablePCBs[availablePCBs.length - 1]?.id,
    components: internalComponents,
    startedAt: new Date('2024-01-16T09:00:00Z'),
  });

  // Internal completed straps (4 completed - M and L sizes)
  for (let i = 0; i < 4; i++) {
    const size = i < 2 ? 'M' : 'L';
    const day = String(3 + i).padStart(2, '0');
    straps.push({
      uid: getNextUID('INT'),
      workflowId: internalWorkflow.id,
      workflowVersion: internalWorkflow.version,
      workflowSnapshot: internalWorkflow as any,
      status: StrapStatus.Complete,
      priority: StrapPriority.Normal,
      currentStepIndex: 6,
      size: size,
      components: internalComponents,
      startedAt: new Date(`2024-01-${day}T09:00:00Z`),
      completedAt: new Date(`2024-01-${day}T17:00:00Z`),
      completedBy: technician?.id,
    });
  }

  // Create all straps
  for (const strap of straps) {
    await prisma.strap.upsert({
      where: { uid: strap.uid },
      update: {},
      create: strap,
    });
  }

  const completedRespiration = straps.filter(s => s.status === StrapStatus.Complete && s.workflowId === respirationWorkflow.id);
  const completedBlast = straps.filter(s => s.status === StrapStatus.Complete && s.workflowId === blastWorkflow.id);
  const completedInternal = straps.filter(s => s.status === StrapStatus.Complete && s.workflowId === internalWorkflow.id);

  console.log(`✓ Created ${straps.length} straps:`);
  console.log(`  - Respiration: ${respirationInProduction.length} in production, ${completedRespiration.length} completed (S:5, M:8, L:7)`);
  console.log(`  - Blast: 1 in production, ${completedBlast.length} completed (one size fits all)`);
  console.log(`  - Internal: 1 in production, ${completedInternal.length} completed (M:2, L:2)`);
}

/**
 * Seed Finished Straps
 * Creates FinishedStrap entries for all completed straps
 */
async function seedFinishedStraps() {
  console.log('Creating finished strap records...');

  // Get all completed straps
  const completedStraps = await prisma.strap.findMany({
    where: { status: StrapStatus.Complete },
  });

  // Get a technician user for quality verification
  const technician = await prisma.user.findFirst({
    where: { role: UserRole.Technician },
  });

  if (!technician) {
    console.log('⚠ Technician user not found, skipping finished strap seeding');
    return;
  }

  let createdCount = 0;
  for (const strap of completedStraps) {
    // Check if FinishedStrap already exists
    const existing = await prisma.finishedStrap.findUnique({
      where: { strapUid: strap.uid },
    });

    if (!existing && strap.completedAt) {
      await prisma.finishedStrap.create({
        data: {
          strapUid: strap.uid,
          completedAt: strap.completedAt,
          qualityVerifiedBy: technician.id,
          completionMetrics: {
            totalDuration: strap.completedAt.getTime() - (strap.startedAt?.getTime() || 0),
            stepsCompleted: strap.currentStepIndex + 1,
            efficiency: 95 + Math.random() * 5, // 95-100% efficiency
          },
          componentSnapshot: strap.components as any,
          isAvailableForOrders: true,
        },
      });
      createdCount++;
    }
  }

  console.log(`✓ Created ${createdCount} finished strap records`);
}

/**
 * Seed Standing Inventory
 * Story 4.5.4: Standing Inventory tracking
 */
async function seedStandingInventory() {
  console.log('Seeding standing inventory...');

  // Count completed straps by product line and size
  const respirationS = await prisma.strap.count({
    where: {
      workflow: { productLine: 'Respiration' },
      status: StrapStatus.Complete,
      size: 'S',
    },
  });

  const respirationM = await prisma.strap.count({
    where: {
      workflow: { productLine: 'Respiration' },
      status: StrapStatus.Complete,
      size: 'M',
    },
  });

  const respirationL = await prisma.strap.count({
    where: {
      workflow: { productLine: 'Respiration' },
      status: StrapStatus.Complete,
      size: 'L',
    },
  });

  const blastTotal = await prisma.strap.count({
    where: {
      workflow: { productLine: 'Blast' },
      status: StrapStatus.Complete,
    },
  });

  const internalM = await prisma.strap.count({
    where: {
      workflow: { productLine: 'Internal' },
      status: StrapStatus.Complete,
      size: 'M',
    },
  });

  const internalL = await prisma.strap.count({
    where: {
      workflow: { productLine: 'Internal' },
      status: StrapStatus.Complete,
      size: 'L',
    },
  });

  const standingInventoryItems = [
    // Respiration product line - tracking per size (target: 10 each)
    {
      productLine: 'Respiration',
      targetCount: 10,
      currentCount: respirationS,
      trackingMode: TrackingMode.PER_SIZE,
      size: 'S',
      isActive: true,
    },
    {
      productLine: 'Respiration',
      targetCount: 10,
      currentCount: respirationM,
      trackingMode: TrackingMode.PER_SIZE,
      size: 'M',
      isActive: true,
    },
    {
      productLine: 'Respiration',
      targetCount: 10,
      currentCount: respirationL,
      trackingMode: TrackingMode.PER_SIZE,
      size: 'L',
      isActive: true,
    },
    // Blast product line - tracking total across all sizes (target: 10)
    {
      productLine: 'Blast',
      targetCount: 10,
      currentCount: blastTotal,
      trackingMode: TrackingMode.TOTAL,
      size: null,
      isActive: true,
    },
    // Internal product line - tracking per size (target: 10 each)
    {
      productLine: 'Internal',
      targetCount: 10,
      currentCount: internalM,
      trackingMode: TrackingMode.PER_SIZE,
      size: 'M',
      isActive: true,
    },
    {
      productLine: 'Internal',
      targetCount: 10,
      currentCount: internalL,
      trackingMode: TrackingMode.PER_SIZE,
      size: 'L',
      isActive: true,
    },
  ];

  for (const item of standingInventoryItems) {
    await prisma.standingInventory.upsert({
      where: {
        productLine_size: {
          productLine: item.productLine,
          size: item.size || '',
        },
      },
      update: {
        targetCount: item.targetCount,
        currentCount: item.currentCount,
        trackingMode: item.trackingMode,
        isActive: item.isActive,
      },
      create: item,
    });
  }

  console.log(`✓ Created ${standingInventoryItems.length} standing inventory items`);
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
    await seedStraps();
    await seedFinishedStraps();
    await seedStandingInventory();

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
