/**
 * Database Seed Script
 * Story 1.2: Database Schema and Migration System
 *
 * Creates initial sample data for development and testing:
 * - 4 users (one per role)
 * - Sample components across all categories (enclosures, PCBs, fibers, materials)
 * - 3 workflows (Respiration, Blast, Internal Concept)
 * - 10 sample PCBs with sequential serial numbers
 * - 12 straps (10 Respiration, 1 Blast, 1 Internal)
 */

import { PrismaClient, UserRole, ComponentCategory, PCBStatus, TestStatus, StrapStatus, StrapPriority } from '@prisma/client';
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

  // Get all components for ID lookup
  const componentMap = new Map();
  const allComponents = await prisma.component.findMany();
  allComponents.forEach(comp => {
    componentMap.set(comp.sku, comp.id);
  });

  const workflows = getWorkflowDefinitions(componentMap);

  /* OLD WORKFLOWS - REPLACED BY getWorkflowDefinitions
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
          name: 'Strap embroidery',
          description: 'Embroider chest strap (consumes small/medium/large chest strap material based on size selection)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 900,
          parameters: [
            {
              name: 'size',
              type: 'select',
              required: true,
              options: ['small', 'medium', 'large'],
              defaultValue: 'medium',
            },
          ],
          requiredComponents: [],
          conditionalComponents: [
            {
              condition: "parameters.size === 'small'",
              componentId: componentMap.get('MAT-STRAP-SMALL'),
              quantity: 1,
              consumeOnComplete: true,
            },
            {
              condition: "parameters.size === 'medium'",
              componentId: componentMap.get('MAT-STRAP-MEDIUM'),
              quantity: 1,
              consumeOnComplete: true,
            },
            {
              condition: "parameters.size === 'large'",
              componentId: componentMap.get('MAT-STRAP-LARGE'),
              quantity: 1,
              consumeOnComplete: true,
            },
          ],
        },
        {
          stepNumber: 2,
          name: 'Tack mold',
          description: 'Apply tack mold (consumes 4mL Elastosil FX10 + 45cm Crystaltec 1.6mm)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 1800,
          requiredComponents: [
            {
              componentId: componentMap.get('MAT-ELASTOSIL-FX10'),
              quantity: 4,
              consumeOnComplete: true,
            },
            {
              componentId: componentMap.get('FIB-CRYS-16MM'),
              quantity: 0.45,
              consumeOnComplete: true,
            },
          ],
        },
        {
          stepNumber: 3,
          name: 'Over mold',
          description: 'Apply over mold (consumes 7mL Elastosil FX10)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 1800,
          requiredComponents: [
            {
              componentId: componentMap.get('MAT-ELASTOSIL-FX10'),
              quantity: 7,
              consumeOnComplete: true,
            },
          ],
        },
        {
          stepNumber: 4,
          name: 'Enclosure integration',
          description: 'Integrate enclosure (consumes R5.05 Enc V2.02)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 600,
          requiredComponents: [
            {
              componentId: componentMap.get('ENC-R505-V202'),
              quantity: 1,
              consumeOnComplete: true,
            },
          ],
        },
        {
          stepNumber: 5,
          name: 'Bridge mold',
          description: 'Apply bridge mold (consumes 8mL Elastosil FX10)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 1800,
          requiredComponents: [
            {
              componentId: componentMap.get('MAT-ELASTOSIL-FX10'),
              quantity: 8,
              consumeOnComplete: true,
            },
          ],
        },
        {
          stepNumber: 6,
          name: 'Integrate PCB',
          description: 'Integrate PCB (initiates PCB assignment dialog)',
          type: 'PCBAssignment',
          requiredRole: 'Technician',
          estimatedDuration: 600,
          requiresPCBAssignment: true,
          requiredComponents: [],
        },
        {
          stepNumber: 7,
          name: 'Baseline test and gain resistor swap',
          description: 'Perform baseline test and swap gain resistor (consumes USB-C port cover)',
          type: 'QualityGate',
          requiredRole: 'Engineer',
          estimatedDuration: 1800,
          requiredComponents: [
            {
              componentId: componentMap.get('PART-USBC-COVER'),
              quantity: 1,
              consumeOnComplete: true,
            },
          ],
        },
        {
          stepNumber: 8,
          name: 'Stretch rig testing',
          description: 'Perform stretch rig testing',
          type: 'QualityGate',
          requiredRole: 'Engineer',
          estimatedDuration: 900,
          requiredComponents: [],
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
          name: 'Strap embroidery',
          description: 'Embroider chest strap (consumes small/medium/large chest strap material based on size selection)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 900,
          parameters: [
            {
              name: 'size',
              type: 'select',
              required: true,
              options: ['small', 'medium', 'large'],
              defaultValue: 'medium',
            },
          ],
          requiredComponents: [],
          conditionalComponents: [
            {
              condition: "parameters.size === 'small'",
              componentId: componentMap.get('MAT-STRAP-SMALL'),
              quantity: 1,
              consumeOnComplete: true,
            },
            {
              condition: "parameters.size === 'medium'",
              componentId: componentMap.get('MAT-STRAP-MEDIUM'),
              quantity: 1,
              consumeOnComplete: true,
            },
            {
              condition: "parameters.size === 'large'",
              componentId: componentMap.get('MAT-STRAP-LARGE'),
              quantity: 1,
              consumeOnComplete: true,
            },
          ],
        },
        {
          stepNumber: 2,
          name: 'Tack mold',
          description: 'Apply tack mold (consumes 4mL Elastosil FX10 + 45cm Crystaltec 1.6mm)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 1800,
          resourceConsumption: [
            {
              componentSku: 'MAT-ELASTOSIL-FX10',
              quantity: 4,
              unit: 'mL',
            },
            {
              componentSku: 'FIB-CRYS-16MM',
              quantity: 45,
              unit: 'cm',
            },
          ],
        },
        {
          stepNumber: 3,
          name: 'Over mold',
          description: 'Apply over mold (consumes 7mL Elastosil FX10)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 1800,
          resourceConsumption: [
            {
              componentSku: 'MAT-ELASTOSIL-FX10',
              quantity: 7,
              unit: 'mL',
            },
          ],
        },
        {
          stepNumber: 4,
          name: 'Enclosure integration',
          description: 'Integrate enclosure (consumes R5.05 Enc V2.02)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 600,
          resourceConsumption: [
            {
              componentSku: 'ENC-R505-V202',
              quantity: 1,
            },
          ],
        },
        {
          stepNumber: 5,
          name: 'Integrate PCB',
          description: 'Integrate PCB (initiates PCB assignment dialog)',
          type: 'PCBAssignment',
          requiredRole: 'Technician',
          estimatedDuration: 600,
          requiresPCBAssignment: true,
        },
        {
          stepNumber: 6,
          name: 'Inject optical epoxy',
          description: 'Inject optical epoxy (consumes TOA optical epoxy)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 600,
          resourceConsumption: [
            {
              componentSku: 'MAT-EPOXY-TOA',
              quantity: 2,
              unit: 'mL',
            },
          ],
        },
        {
          stepNumber: 7,
          name: 'UV cure',
          description: 'UV cure process (6 hours)',
          type: 'Manual',
          requiredRole: 'Technician',
          estimatedDuration: 21600,
        },
        {
          stepNumber: 8,
          name: 'Inject IR blocking epoxy',
          description: 'Inject IR blocking epoxy (consumes IR blocking epoxy + USB-C port plug)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 600,
          resourceConsumption: [
            {
              componentSku: 'MAT-EPOXY-IR-BLOCK',
              quantity: 1.5,
              unit: 'mL',
            },
            {
              componentSku: 'PART-USBC-PLUG',
              quantity: 1,
            },
          ],
        },
        {
          stepNumber: 9,
          name: 'Bridge mold',
          description: 'Apply bridge mold (consumes 8mL Elastosil FX10)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 1800,
          resourceConsumption: [
            {
              componentSku: 'MAT-ELASTOSIL-FX10',
              quantity: 8,
              unit: 'mL',
            },
          ],
        },
        {
          stepNumber: 10,
          name: 'Top plate fiber integration',
          description: 'Integrate top plate fiber (consumes Franplast)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 1200,
          resourceConsumption: [
            {
              componentSku: 'FIB-FRANPLAST',
              quantity: 30,
              unit: 'cm',
            },
          ],
        },
        {
          stepNumber: 11,
          name: 'Inject transparent epoxy',
          description: 'Inject transparent epoxy (consumes transparent epoxy)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 600,
          resourceConsumption: [
            {
              componentSku: 'MAT-EPOXY-TRANS',
              quantity: 1.5,
              unit: 'mL',
            },
          ],
        },
        {
          stepNumber: 12,
          name: 'Baseline test and gain resistor swap',
          description: 'Perform baseline test and swap gain resistor',
          type: 'QualityGate',
          requiredRole: 'Engineer',
          estimatedDuration: 1800,
        },
        {
          stepNumber: 13,
          name: 'Stretch rig testing',
          description: 'Perform stretch rig testing',
          type: 'QualityGate',
          requiredRole: 'Engineer',
          estimatedDuration: 900,
        },
      ],
    },
    {
      name: 'Internal Concept Production',
      version: 1,
      productLine: 'Internal',
      description: 'Workflow for internal sensor assemblies',
      isActive: true,
      isDefault: true,
      steps: [
        {
          stepNumber: 1,
          name: 'Strap end clamping prep',
          description: 'Prepare strap end clamping (consumes strap end clamp)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 600,
          resourceConsumption: [
            {
              componentSku: 'PART-STRAP-CLAMP',
              quantity: 2,
            },
          ],
        },
        {
          stepNumber: 2,
          name: 'Glue enclosure to strap',
          description: 'Glue enclosure to strap (consumes RT.01 Internal Concept)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 900,
          resourceConsumption: [
            {
              componentSku: 'ENC-RT01-INTERNAL',
              quantity: 1,
            },
          ],
        },
        {
          stepNumber: 3,
          name: 'Integrate fiber',
          description: 'Integrate fiber (consumes Crystaltec 1.6mm)',
          type: 'ResourceConsumption',
          requiredRole: 'Technician',
          estimatedDuration: 1200,
          resourceConsumption: [
            {
              componentSku: 'FIB-CRYS-16MM',
              quantity: 35,
              unit: 'cm',
            },
          ],
        },
        {
          stepNumber: 4,
          name: 'Integrate PCB',
          description: 'Integrate PCB (initiates PCB assignment dialog)',
          type: 'PCBAssignment',
          requiredRole: 'Technician',
          estimatedDuration: 600,
          requiresPCBAssignment: true,
        },
        {
          stepNumber: 5,
          name: 'Baseline test and gain resistor swap',
          description: 'Perform baseline test and swap gain resistor',
          type: 'QualityGate',
          requiredRole: 'Engineer',
          estimatedDuration: 1800,
        },
        {
          stepNumber: 6,
          name: 'Stretch rig testing',
          description: 'Perform stretch rig testing',
          type: 'QualityGate',
          requiredRole: 'Engineer',
          estimatedDuration: 900,
        },
      ],
    },
  ];
  */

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

  // Get some PCBs for assignment
  const availablePCBs = await prisma.pCB.findMany({
    take: 8,
    where: {
      OR: [
        { status: PCBStatus.Available },
        { status: PCBStatus.Flashed }
      ]
    },
  });

  const straps = [
    // Respiration straps (10 total)
    {
      uid: 'RESP-2024-001',
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Complete,
      priority: StrapPriority.Normal,
      currentStepIndex: 8,
      pcbId: availablePCBs[0]?.id,
      startedAt: new Date('2024-01-15T08:00:00Z'),
      completedAt: new Date('2024-01-15T14:30:00Z'),
    },
    {
      uid: 'RESP-2024-002',
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Complete,
      priority: StrapPriority.Normal,
      currentStepIndex: 8,
      pcbId: availablePCBs[1]?.id,
      startedAt: new Date('2024-01-15T09:00:00Z'),
      completedAt: new Date('2024-01-15T15:45:00Z'),
    },
    {
      uid: 'RESP-2024-003',
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.Normal,
      currentStepIndex: 5,
      pcbId: availablePCBs[2]?.id,
      startedAt: new Date('2024-01-16T08:00:00Z'),
    },
    {
      uid: 'RESP-2024-004',
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.High,
      currentStepIndex: 7,
      pcbId: availablePCBs[3]?.id,
      startedAt: new Date('2024-01-16T09:30:00Z'),
    },
    {
      uid: 'RESP-2024-005',
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.Normal,
      currentStepIndex: 3,
      startedAt: new Date('2024-01-16T10:00:00Z'),
    },
    {
      uid: 'RESP-2024-006',
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Queued,
      priority: StrapPriority.Normal,
      currentStepIndex: 0,
    },
    {
      uid: 'RESP-2024-007',
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Queued,
      priority: StrapPriority.Normal,
      currentStepIndex: 0,
    },
    {
      uid: 'RESP-2024-008',
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Testing,
      priority: StrapPriority.Normal,
      currentStepIndex: 7,
      pcbId: availablePCBs[4]?.id,
      startedAt: new Date('2024-01-15T13:00:00Z'),
    },
    {
      uid: 'RESP-2024-009',
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.Blocked,
      priority: StrapPriority.High,
      currentStepIndex: 4,
      startedAt: new Date('2024-01-16T07:00:00Z'),
      productionNotes: 'Waiting for Elastosil FX10 restock',
    },
    {
      uid: 'RESP-2024-010',
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.Normal,
      currentStepIndex: 1,
      startedAt: new Date('2024-01-16T11:00:00Z'),
    },

    // Blast strap (1)
    {
      uid: 'BLAST-2024-001',
      workflowId: blastWorkflow.id,
      workflowVersion: blastWorkflow.version,
      workflowSnapshot: blastWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.Normal,
      currentStepIndex: 6,
      pcbId: availablePCBs[5]?.id,
      startedAt: new Date('2024-01-15T08:00:00Z'),
      productionNotes: 'UV cure in progress - estimated completion 14:00',
    },

    // Internal Concept strap (1)
    {
      uid: 'INT-2024-001',
      workflowId: internalWorkflow.id,
      workflowVersion: internalWorkflow.version,
      workflowSnapshot: internalWorkflow as any,
      status: StrapStatus.InProgress,
      priority: StrapPriority.High,
      currentStepIndex: 3,
      pcbId: availablePCBs[6]?.id,
      startedAt: new Date('2024-01-16T09:00:00Z'),
    },
  ];

  for (const strap of straps) {
    await prisma.strap.upsert({
      where: { uid: strap.uid },
      update: {},
      create: strap,
    });
  }

  console.log(`✓ Created ${straps.length} straps (10 Respiration, 1 Blast, 1 Internal)`);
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
