/**
 * Database Seed Script
 * Story 1.2: Database Schema and Migration System
 *
 * Creates initial sample data for development and testing:
 * - 4 users (one per role)
 * - Sample components across all categories (enclosures, PCBs, fibers, materials)
 * - 3 workflows (Respiration, Blast, Internal Concept) - all Published
 * - 60+ PCBs with sequential serial numbers linked to specific PCB components
 * - 50+ respiration straps across all stages, plus Blast and Internal straps
 * - Standing inventory items tracking completed straps
 */

import { PrismaClient, UserRole, ComponentCategory, PCBStatus, TestStatus, StrapStatus, StrapPriority, WorkflowStatus, TrackingMode, SizeOption, Prisma } from '@prisma/client';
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
      preferences: { theme: 'light', notifications: true },
    },
    {
      email: 'engineer@straptracker.local',
      name: 'John Engineer',
      passwordHash: defaultPassword,
      role: UserRole.Engineer,
      isActive: true,
      preferences: { theme: 'light', notifications: true },
    },
    {
      email: 'tech@straptracker.local',
      name: 'Sarah Technician',
      passwordHash: defaultPassword,
      role: UserRole.Technician,
      isActive: true,
      preferences: { theme: 'light', notifications: true },
    },
    {
      email: 'ordermgmt@straptracker.local',
      name: 'Mike OrderMgmt',
      passwordHash: defaultPassword,
      role: UserRole.OrderManagement,
      isActive: true,
      preferences: { theme: 'light', notifications: true },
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
 * Seed Product Lines
 * Story 5.4: Product Line Management
 */
async function seedProductLines() {
  console.log('Seeding product lines...');

  // Get the engineer user to set as creator
  const engineer = await prisma.user.findUnique({
    where: { email: 'engineer@straptracker.local' },
  });

  const productLines: Array<{
    name: string;
    code: string;
    sizeOption: SizeOption;
    availableSizes: string[] | typeof Prisma.DbNull;
    description: string;
    isActive: boolean;
    metadata: Record<string, string>;
    createdBy: string | undefined;
  }> = [
    {
      name: 'Respiration',
      code: 'RESP',
      sizeOption: SizeOption.STANDARD,
      availableSizes: ['S', 'M', 'L'],
      description: 'Standard respiration monitoring straps with multiple size options',
      isActive: true,
      metadata: { category: 'medical', priority: 'high' },
      createdBy: engineer?.id,
    },
    {
      name: 'Blast',
      code: 'BLST',
      sizeOption: SizeOption.ONE_SIZE,
      availableSizes: Prisma.DbNull,
      description: 'Blast monitoring straps for industrial applications',
      isActive: true,
      metadata: { category: 'industrial', priority: 'medium' },
      createdBy: engineer?.id,
    },
    {
      name: 'Internal',
      code: 'INTL',
      sizeOption: SizeOption.STANDARD,
      availableSizes: ['M', 'L'],
      description: 'Internal concept prototype straps for R&D testing',
      isActive: true,
      metadata: { category: 'prototype', priority: 'low' },
      createdBy: engineer?.id,
    },
  ];

  const createdProductLines = [];
  for (const pl of productLines) {
    const created = await prisma.productLine.upsert({
      where: { code: pl.code },
      update: {},
      create: {
        name: pl.name,
        code: pl.code,
        sizeOption: pl.sizeOption,
        availableSizes: pl.availableSizes,
        description: pl.description,
        isActive: pl.isActive,
        metadata: pl.metadata,
        createdBy: pl.createdBy ?? undefined,
      },
    });
    createdProductLines.push(created);
  }

  console.log(`✓ Created ${productLines.length} product lines`);
  return createdProductLines;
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
      subCategory: 'Respiration',
      description: 'Standard R5.05 enclosure version 2.02 for respiration straps',
      unitOfMeasure: 'ea',
      currentStock: 150,
      allocatedQuantity: 0,
      reorderThreshold: 30,
      unitCost: 12.50,
      compatibilityRules: { compatibleWith: ['PCB-R505', 'PCB-R506'] },
      metadata: { supplier: 'Enclosure Corp', leadTime: '2 weeks' },
      isActive: true,
    },
    {
      sku: 'ENC-R505-BLAST-V202',
      name: 'R5.05 Enc Blast V2.02',
      category: ComponentCategory.Enclosure,
      subCategory: 'Blast',
      description: 'R5.05 blast enclosure version 2.02 with reinforced housing',
      unitOfMeasure: 'ea',
      currentStock: 80,
      allocatedQuantity: 0,
      reorderThreshold: 20,
      unitCost: 18.75,
      compatibilityRules: { compatibleWith: ['PCB-B501', 'PCB-B4D'] },
      metadata: { supplier: 'Enclosure Corp', leadTime: '3 weeks' },
      isActive: true,
    },
    {
      sku: 'ENC-RT01-INTERNAL',
      name: 'RT.01 Internal Concept',
      category: ComponentCategory.Enclosure,
      subCategory: 'Internal',
      description: 'RT.01 internal concept enclosure for prototype testing',
      unitOfMeasure: 'ea',
      currentStock: 100,
      allocatedQuantity: 0,
      reorderThreshold: 25,
      unitCost: 10.00,
      compatibilityRules: { compatibleWith: ['PCB-RT01'] },
      metadata: { supplier: 'Enclosure Corp', leadTime: '1 week' },
      isActive: true,
    },

    // PCB Components
    {
      sku: 'PCB-R504',
      name: 'R5.04',
      category: ComponentCategory.PCB,
      subCategory: 'Respiration',
      description: 'R5.04 PCB for legacy respiration straps',
      unitOfMeasure: 'ea',
      currentStock: 50,
      allocatedQuantity: 0,
      reorderThreshold: 15,
      unitCost: 45.00,
      compatibilityRules: { firmwareVersions: ['1.0', '1.1', '1.2'] },
      metadata: { revision: 'Rev C', manufacturer: 'PCB Works' },
      isActive: true,
    },
    {
      sku: 'PCB-R505',
      name: 'R5.05',
      category: ComponentCategory.PCB,
      subCategory: 'Respiration',
      description: 'R5.05 PCB - current standard for respiration straps',
      unitOfMeasure: 'ea',
      currentStock: 100,
      allocatedQuantity: 0,
      reorderThreshold: 25,
      unitCost: 45.00,
      compatibilityRules: { firmwareVersions: ['2.0', '2.1', '2.2'] },
      metadata: { revision: 'Rev A', manufacturer: 'PCB Works' },
      isActive: true,
    },
    {
      sku: 'PCB-R506',
      name: 'R5.06',
      category: ComponentCategory.PCB,
      subCategory: 'Respiration',
      description: 'R5.06 PCB - next generation respiration board',
      unitOfMeasure: 'ea',
      currentStock: 75,
      allocatedQuantity: 0,
      reorderThreshold: 20,
      unitCost: 48.00,
      compatibilityRules: { firmwareVersions: ['3.0', '3.1'] },
      metadata: { revision: 'Rev A', manufacturer: 'PCB Works' },
      isActive: true,
    },
    {
      sku: 'PCB-R5M01',
      name: 'R5M.01',
      category: ComponentCategory.PCB,
      subCategory: 'Respiration',
      description: 'R5M.01 PCB - miniaturized respiration board',
      unitOfMeasure: 'ea',
      currentStock: 60,
      allocatedQuantity: 0,
      reorderThreshold: 15,
      unitCost: 52.00,
      compatibilityRules: { firmwareVersions: ['2.0', '2.1'] },
      metadata: { revision: 'Rev B', manufacturer: 'PCB Works' },
      isActive: true,
    },
    {
      sku: 'PCB-RT01',
      name: 'RT.01',
      category: ComponentCategory.PCB,
      subCategory: 'Internal',
      description: 'RT.01 PCB for internal concept prototypes',
      unitOfMeasure: 'ea',
      currentStock: 80,
      allocatedQuantity: 0,
      reorderThreshold: 20,
      unitCost: 42.00,
      compatibilityRules: { firmwareVersions: ['1.0', '1.1'] },
      metadata: { revision: 'Rev A', manufacturer: 'PCB Works' },
      isActive: true,
    },
    {
      sku: 'PCB-R801',
      name: 'R8.01',
      category: ComponentCategory.PCB,
      subCategory: 'Advanced',
      description: 'R8.01 PCB - advanced monitoring capabilities',
      unitOfMeasure: 'ea',
      currentStock: 40,
      allocatedQuantity: 0,
      reorderThreshold: 10,
      unitCost: 55.00,
      compatibilityRules: { firmwareVersions: ['1.0'] },
      metadata: { revision: 'Rev A', manufacturer: 'PCB Works' },
      isActive: true,
    },
    {
      sku: 'PCB-CS01',
      name: 'CS.01',
      category: ComponentCategory.PCB,
      subCategory: 'Custom',
      description: 'CS.01 PCB - custom sensor integration board',
      unitOfMeasure: 'ea',
      currentStock: 30,
      allocatedQuantity: 0,
      reorderThreshold: 10,
      unitCost: 46.00,
      compatibilityRules: { firmwareVersions: ['1.0', '1.1'] },
      metadata: { revision: 'Rev B', manufacturer: 'PCB Works' },
      isActive: true,
    },
    {
      sku: 'PCB-B4D',
      name: 'B4d',
      category: ComponentCategory.PCB,
      subCategory: 'Blast',
      description: 'B4d PCB - legacy blast monitoring board',
      unitOfMeasure: 'ea',
      currentStock: 25,
      allocatedQuantity: 0,
      reorderThreshold: 8,
      unitCost: 44.00,
      compatibilityRules: { firmwareVersions: ['1.0', '1.1', '1.2'] },
      metadata: { revision: 'Rev D', manufacturer: 'PCB Works' },
      isActive: true,
    },
    {
      sku: 'PCB-B501',
      name: 'B5.01',
      category: ComponentCategory.PCB,
      subCategory: 'Blast',
      description: 'B5.01 PCB - current standard for blast straps',
      unitOfMeasure: 'ea',
      currentStock: 55,
      allocatedQuantity: 0,
      reorderThreshold: 15,
      unitCost: 47.00,
      compatibilityRules: { firmwareVersions: ['2.0', '2.1'] },
      metadata: { revision: 'Rev A', manufacturer: 'PCB Works' },
      isActive: true,
    },

    // Fibers
    {
      sku: 'FIB-CRYS-18MM',
      name: 'Crystaltec (1.8mm)',
      category: ComponentCategory.Fiber,
      subCategory: 'Optical',
      description: 'Crystaltec fiber optic cable 1.8mm diameter for high-sensitivity applications',
      unitOfMeasure: 'm',
      currentStock: 500,
      allocatedQuantity: 0,
      reorderThreshold: 100,
      unitCost: 8.50,
      compatibilityRules: { bendRadius: '15mm', attenuation: '0.2dB/m' },
      metadata: { supplier: 'Crystaltec GmbH', color: 'clear' },
      isActive: true,
    },
    {
      sku: 'FIB-CRYS-16MM',
      name: 'Crystaltec (1.6mm)',
      category: ComponentCategory.Fiber,
      subCategory: 'Optical',
      description: 'Crystaltec fiber optic cable 1.6mm diameter - standard production fiber',
      unitOfMeasure: 'm',
      currentStock: 600,
      allocatedQuantity: 0,
      reorderThreshold: 120,
      unitCost: 7.80,
      compatibilityRules: { bendRadius: '12mm', attenuation: '0.18dB/m' },
      metadata: { supplier: 'Crystaltec GmbH', color: 'clear' },
      isActive: true,
    },
    {
      sku: 'FIB-FRANPLAST',
      name: 'Franplast',
      category: ComponentCategory.Fiber,
      subCategory: 'Optical',
      description: 'Franplast fiber optic cable for blast strap top plate integration',
      unitOfMeasure: 'm',
      currentStock: 400,
      allocatedQuantity: 0,
      reorderThreshold: 80,
      unitCost: 9.20,
      compatibilityRules: { bendRadius: '10mm', attenuation: '0.15dB/m' },
      metadata: { supplier: 'Franplast Industries', color: 'amber' },
      isActive: true,
    },
    {
      sku: 'FIB-CLEARFLEX',
      name: 'Clearflex',
      category: ComponentCategory.Fiber,
      subCategory: 'Optical',
      description: 'Clearflex fiber optic cable for flexible routing applications',
      unitOfMeasure: 'm',
      currentStock: 350,
      allocatedQuantity: 0,
      reorderThreshold: 70,
      unitCost: 8.00,
      compatibilityRules: { bendRadius: '8mm', attenuation: '0.22dB/m' },
      metadata: { supplier: 'Clearflex Ltd', color: 'clear' },
      isActive: true,
    },

    // Materials
    {
      sku: 'MAT-STRAP-SMALL',
      name: 'Small Chest Strap',
      category: ComponentCategory.Material,
      subCategory: 'Strap',
      description: 'Small size chest strap material (28-32 inch chest)',
      unitOfMeasure: 'ea',
      currentStock: 200,
      allocatedQuantity: 0,
      reorderThreshold: 40,
      unitCost: 15.00,
      compatibilityRules: { sizeRange: '28-32 inch' },
      metadata: { material: 'Nylon blend', color: 'black' },
      isActive: true,
    },
    {
      sku: 'MAT-STRAP-MEDIUM',
      name: 'Medium Chest Strap',
      category: ComponentCategory.Material,
      subCategory: 'Strap',
      description: 'Medium size chest strap material (32-38 inch chest)',
      unitOfMeasure: 'ea',
      currentStock: 300,
      allocatedQuantity: 0,
      reorderThreshold: 60,
      unitCost: 15.00,
      compatibilityRules: { sizeRange: '32-38 inch' },
      metadata: { material: 'Nylon blend', color: 'black' },
      isActive: true,
    },
    {
      sku: 'MAT-STRAP-LARGE',
      name: 'Large Chest Strap',
      category: ComponentCategory.Material,
      subCategory: 'Strap',
      description: 'Large size chest strap material (38-46 inch chest)',
      unitOfMeasure: 'ea',
      currentStock: 200,
      allocatedQuantity: 0,
      reorderThreshold: 40,
      unitCost: 15.00,
      compatibilityRules: { sizeRange: '38-46 inch' },
      metadata: { material: 'Nylon blend', color: 'black' },
      isActive: true,
    },
    {
      sku: 'MAT-ELASTOSIL-FX10',
      name: 'Elastosil FX10',
      category: ComponentCategory.Material,
      subCategory: 'Silicone',
      description: 'Elastosil FX10 molding silicone for encapsulation',
      unitOfMeasure: 'mL',
      currentStock: 5000,
      allocatedQuantity: 0,
      reorderThreshold: 1000,
      unitCost: 0.50,
      compatibilityRules: { cureTime: '24 hours', hardness: 'Shore A 10' },
      metadata: { supplier: 'Wacker Chemie', mixRatio: '1:1' },
      isActive: true,
    },
    {
      sku: 'MAT-SS3006SF',
      name: 'SS-3006SF',
      category: ComponentCategory.Material,
      subCategory: 'Adhesive',
      description: 'SS-3006SF silicone adhesive for bonding applications',
      unitOfMeasure: 'mL',
      currentStock: 800,
      allocatedQuantity: 0,
      reorderThreshold: 150,
      unitCost: 1.20,
      compatibilityRules: { cureTime: '4 hours', bondStrength: 'high' },
      metadata: { supplier: 'Silicone Solutions', color: 'clear' },
      isActive: true,
    },
    {
      sku: 'MAT-EPOXY-IR-BLOCK',
      name: 'IR blocking epoxy',
      category: ComponentCategory.Material,
      subCategory: 'Epoxy',
      description: 'Infrared blocking epoxy for optical sensor isolation',
      unitOfMeasure: 'mL',
      currentStock: 300,
      allocatedQuantity: 0,
      reorderThreshold: 60,
      unitCost: 35.00,
      compatibilityRules: { cureTime: '2 hours', wavelengthBlock: '700-1100nm' },
      metadata: { supplier: 'Optical Adhesives Inc', color: 'black' },
      isActive: true,
    },
    {
      sku: 'MAT-EPOXY-TRANS',
      name: 'Transparent epoxy',
      category: ComponentCategory.Material,
      subCategory: 'Epoxy',
      description: 'Transparent epoxy for optical pathway protection',
      unitOfMeasure: 'mL',
      currentStock: 350,
      allocatedQuantity: 0,
      reorderThreshold: 70,
      unitCost: 28.00,
      compatibilityRules: { cureTime: '1 hour', transmission: '>95%' },
      metadata: { supplier: 'Optical Adhesives Inc', color: 'clear' },
      isActive: true,
    },
    {
      sku: 'MAT-EPOXY-TOA',
      name: 'TOA optical epoxy',
      category: ComponentCategory.Material,
      subCategory: 'Epoxy',
      description: 'TOA optical epoxy for fiber-to-sensor connections',
      unitOfMeasure: 'mL',
      currentStock: 400,
      allocatedQuantity: 0,
      reorderThreshold: 80,
      unitCost: 32.00,
      compatibilityRules: { cureTime: '6 hours UV', refractiveIndex: '1.52' },
      metadata: { supplier: 'TOA Optical', color: 'clear' },
      isActive: true,
    },

    // Other components
    {
      sku: 'PART-USBC-COVER',
      name: 'USB-C port cover',
      category: ComponentCategory.Other,
      subCategory: 'Accessory',
      description: 'USB-C port protective cover for environmental sealing',
      unitOfMeasure: 'ea',
      currentStock: 300,
      allocatedQuantity: 0,
      reorderThreshold: 60,
      unitCost: 1.50,
      compatibilityRules: { ipRating: 'IP67' },
      metadata: { material: 'Silicone', color: 'black' },
      isActive: true,
    },
    {
      sku: 'PART-USBC-PLUG',
      name: 'USB-C port plug',
      category: ComponentCategory.Other,
      subCategory: 'Accessory',
      description: 'USB-C port plug for permanent sealing in blast applications',
      unitOfMeasure: 'ea',
      currentStock: 280,
      allocatedQuantity: 0,
      reorderThreshold: 55,
      unitCost: 1.80,
      compatibilityRules: { ipRating: 'IP68' },
      metadata: { material: 'EPDM', color: 'black' },
      isActive: true,
    },
    {
      sku: 'PART-STRAP-CLAMP',
      name: 'Strap end clamp',
      category: ComponentCategory.Other,
      subCategory: 'Hardware',
      description: 'Strap end clamping component for secure attachment',
      unitOfMeasure: 'ea',
      currentStock: 400,
      allocatedQuantity: 0,
      reorderThreshold: 80,
      unitCost: 2.25,
      compatibilityRules: { loadCapacity: '50N' },
      metadata: { material: 'Stainless Steel 316', finish: 'brushed' },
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

  // Get product lines for linking
  const productLines = await prisma.productLine.findMany();
  const productLineMap = new Map(productLines.map(pl => [pl.name, pl.id]));

  const workflows = getWorkflowDefinitions(componentMap);

  for (const workflow of workflows) {
    const productLineId = productLineMap.get(workflow.productLine);

    await prisma.workflow.upsert({
      where: {
        name_version: {
          name: workflow.name,
          version: workflow.version
        }
      },
      update: {
        status: WorkflowStatus.Published,
        productLineId: productLineId,
      },
      create: {
        ...workflow,
        productLineId: productLineId,
        status: WorkflowStatus.Published,
        documentation: `Standard operating procedure for ${workflow.productLine} strap production. Follow all steps in sequence.`,
        tags: [workflow.productLine, 'production', 'v1'],
        sizeConfiguration: workflow.productLine === 'Blast'
          ? { option: 'ONE_SIZE' }
          : { option: 'STANDARD', sizes: ['S', 'M', 'L'] },
        createdBy: engineer.id,
        updatedBy: engineer.id,
      },
    });
  }

  console.log(`✓ Created ${workflows.length} workflows`);
}

/**
 * Seed PCBs - Create PCBs linked to specific PCB components
 */
async function seedPCBs() {
  console.log('Seeding PCBs...');

  // Get the technician user for flash/test tracking
  const technician = await prisma.user.findFirst({
    where: { role: UserRole.Technician },
  });

  if (!technician) {
    throw new Error('Technician user not found - users must be seeded first');
  }

  // Get PCB components by SKU
  const pcbComponents = await prisma.component.findMany({
    where: { category: ComponentCategory.PCB },
  });

  const componentBySku = new Map(pcbComponents.map(c => [c.sku, c]));

  const r505Component = componentBySku.get('PCB-R505');
  const b501Component = componentBySku.get('PCB-B501');
  const rt01Component = componentBySku.get('PCB-RT01');

  if (!r505Component || !b501Component || !rt01Component) {
    console.log('⚠ PCB components not found, skipping PCB seeding');
    return;
  }

  const pcbs: Array<{
    serialNumber: string;
    componentId: string;
    status: PCBStatus;
    testStatus: TestStatus;
    firmwareVersion: string;
    notes: string;
  }> = [];

  // R5.05 PCBs for Respiration straps (40 total)
  for (let i = 1; i <= 40; i++) {
    const serialNumber = String(i).padStart(6, '0');
    let status: PCBStatus;
    let testStatus: TestStatus;
    let notes: string;

    if (i <= 20) {
      // First 20: Available and tested
      status = PCBStatus.Available;
      testStatus = TestStatus.Pass;
      notes = 'Ready for production assignment';
    } else if (i <= 30) {
      // Next 10: Flashed but awaiting test
      status = PCBStatus.Flashed;
      testStatus = TestStatus.Pending;
      notes = 'Flashed with firmware, awaiting functional test';
    } else if (i <= 35) {
      // Next 5: Unflashed
      status = PCBStatus.Unflashed;
      testStatus = TestStatus.Pending;
      notes = 'New from inventory, needs flashing';
    } else if (i <= 38) {
      // Next 3: In use (will be assigned to straps)
      status = PCBStatus.InUse;
      testStatus = TestStatus.Pass;
      notes = 'Currently assigned to strap in production';
    } else {
      // Last 2: Failed/Quarantined
      status = i === 39 ? PCBStatus.Failed : PCBStatus.Quarantined;
      testStatus = TestStatus.Fail;
      notes = i === 39 ? 'Failed power-on self-test' : 'Quarantined for further investigation';
    }

    pcbs.push({
      serialNumber,
      componentId: r505Component.id,
      status,
      testStatus,
      firmwareVersion: '2.1.0',
      notes,
    });
  }

  // B5.01 PCBs for Blast straps (15 total)
  for (let i = 41; i <= 55; i++) {
    const serialNumber = String(i).padStart(6, '0');
    let status: PCBStatus;
    let testStatus: TestStatus;
    let notes: string;

    if (i <= 50) {
      status = PCBStatus.Available;
      testStatus = TestStatus.Pass;
      notes = 'Ready for Blast strap production';
    } else if (i <= 53) {
      status = PCBStatus.Flashed;
      testStatus = TestStatus.Pending;
      notes = 'Flashed with Blast firmware, awaiting test';
    } else {
      status = PCBStatus.Unflashed;
      testStatus = TestStatus.Pending;
      notes = 'New Blast PCB from inventory';
    }

    pcbs.push({
      serialNumber,
      componentId: b501Component.id,
      status,
      testStatus,
      firmwareVersion: '2.0.0',
      notes,
    });
  }

  // RT.01 PCBs for Internal straps (10 total)
  for (let i = 56; i <= 65; i++) {
    const serialNumber = String(i).padStart(6, '0');
    let status: PCBStatus;
    let testStatus: TestStatus;
    let notes: string;

    if (i <= 62) {
      status = PCBStatus.Available;
      testStatus = TestStatus.Pass;
      notes = 'Ready for Internal concept production';
    } else {
      status = PCBStatus.Flashed;
      testStatus = TestStatus.Pending;
      notes = 'Flashed with Internal firmware';
    }

    pcbs.push({
      serialNumber,
      componentId: rt01Component.id,
      status,
      testStatus,
      firmwareVersion: '1.1.0',
      notes,
    });
  }

  for (const pcb of pcbs) {
    await prisma.pCB.upsert({
      where: { serialNumber: pcb.serialNumber },
      update: {},
      create: {
        serialNumber: pcb.serialNumber,
        componentId: pcb.componentId,
        status: pcb.status,
        testStatus: pcb.testStatus,
        firmwareVersion: pcb.firmwareVersion,
        notes: pcb.notes,
        history: [],
        flashedAt: pcb.status !== PCBStatus.Unflashed ? new Date('2024-01-10T09:00:00Z') : undefined,
        flashedBy: pcb.status !== PCBStatus.Unflashed ? technician.id : undefined,
        testedAt: pcb.testStatus !== TestStatus.Pending ? new Date('2024-01-10T10:00:00Z') : undefined,
        testedBy: pcb.testStatus !== TestStatus.Pending ? technician.id : undefined,
        createdBy: technician.id,
      },
    });
  }

  console.log(`✓ Created ${pcbs.length} PCBs`);
}

/**
 * Helper function to pre-allocate components for a workflow
 */
function preAllocateComponents(workflow: any, size: string): any[] {
  const steps = workflow.steps || [];
  if (steps.length === 0) {
    return [];
  }

  const componentMap = new Map<string, any>();

  // Aggregate components from all steps
  for (const step of steps) {
    for (const req of step.requiredComponents || []) {
      if (req.componentId) {
        if (componentMap.has(req.componentId)) {
          const existing = componentMap.get(req.componentId)!;
          existing.quantity = (typeof existing.quantity === 'number' ? existing.quantity : 0) +
                              (typeof req.quantity === 'number' ? req.quantity : 0);
        } else {
          componentMap.set(req.componentId, {
            componentId: req.componentId,
            quantity: req.quantity,
            consumedAt: null,
          });
        }
      }
    }

    // Handle conditional components (size-based)
    for (const cond of step.conditionalComponents || []) {
      if (cond.componentId) {
        const conditionMatch =
          (size === 'S' && cond.condition?.includes('small')) ||
          (size === 'M' && cond.condition?.includes('medium')) ||
          (size === 'L' && cond.condition?.includes('large'));

        if (conditionMatch) {
          if (componentMap.has(cond.componentId)) {
            const existing = componentMap.get(cond.componentId)!;
            existing.quantity = (typeof existing.quantity === 'number' ? existing.quantity : 0) +
                                (typeof cond.quantity === 'number' ? cond.quantity : 0);
          } else {
            componentMap.set(cond.componentId, {
              componentId: cond.componentId,
              quantity: cond.quantity,
              consumedAt: null,
            });
          }
        }
      }
    }
  }

  return Array.from(componentMap.values());
}

/**
 * Generate step history for a strap at a given step index
 */
function generateStepHistory(workflow: any, currentStepIndex: number, startedAt: Date): any[] {
  const history = [];
  const steps = workflow.steps || [];

  for (let i = 0; i < Math.min(currentStepIndex, steps.length); i++) {
    const step = steps[i];
    const stepStartTime = new Date(startedAt.getTime() + (i * 3600000)); // 1 hour per step
    const stepEndTime = new Date(stepStartTime.getTime() + (step.estimatedDuration * 1000));

    history.push({
      stepNumber: step.stepNumber,
      stepName: step.name,
      startedAt: stepStartTime.toISOString(),
      completedAt: stepEndTime.toISOString(),
      status: 'completed',
      notes: `Completed step ${step.stepNumber}: ${step.name}`,
    });
  }

  return history;
}

/**
 * Seed Straps - Creates 50+ respiration straps across different stages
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

  // Get users
  const technician = await prisma.user.findFirst({
    where: { role: UserRole.Technician },
  });

  const engineer = await prisma.user.findFirst({
    where: { role: UserRole.Engineer },
  });

  // Get available PCBs
  const availablePCBs = await prisma.pCB.findMany({
    where: {
      status: { in: [PCBStatus.Available, PCBStatus.Flashed] }
    },
    orderBy: { serialNumber: 'asc' },
  });

  const straps: Array<{
    uid: string;
    workflowId: string;
    workflowVersion: number;
    workflowSnapshot: any;
    status: StrapStatus;
    priority: StrapPriority;
    currentStepIndex: number;
    size: string;
    pcbId?: string;
    components: any[];
    stepHistory: any[];
    productionNotes: string;
    assignedTo?: string;
    startedAt?: Date;
    completedAt?: Date;
    scrappedAt?: Date;
    scrapReason?: string;
    createdBy?: string;
    completedBy?: string;
  }> = [];
  let strapCounter = 1;
  let pcbIndex = 0;

  const getNextUID = (prefix: string) => {
    const num = strapCounter++;
    return `${prefix}-2024-${String(num).padStart(4, '0')}`;
  };

  const getNextPCB = () => {
    if (pcbIndex < availablePCBs.length) {
      return availablePCBs[pcbIndex++]?.id;
    }
    return undefined;
  };

  // ============================================================================
  // RESPIRATION STRAPS (50 total across all stages)
  // ============================================================================

  const totalSteps = (respirationWorkflow.steps as any[]).length; // 8 steps

  // Queued straps (8 straps - not yet started)
  const sizes = ['S', 'M', 'L'];
  for (let i = 0; i < 8; i++) {
    const size = sizes[i % 3];
    straps.push({
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow,
      status: StrapStatus.Queued,
      priority: i < 2 ? StrapPriority.High : StrapPriority.Normal,
      currentStepIndex: 0,
      size,
      components: preAllocateComponents(respirationWorkflow, size),
      stepHistory: [],
      productionNotes: `Queued for production - ${size} size strap`,
      createdBy: technician?.id,
    });
  }

  // InProgress straps at various steps (15 straps)
  const inProgressConfigs = [
    { step: 1, size: 'S', priority: StrapPriority.Normal, note: 'Strap embroidery in progress' },
    { step: 1, size: 'M', priority: StrapPriority.Normal, note: 'Strap embroidery in progress' },
    { step: 2, size: 'M', priority: StrapPriority.High, note: 'Tack mold application underway' },
    { step: 2, size: 'L', priority: StrapPriority.Normal, note: 'Tack mold curing' },
    { step: 3, size: 'S', priority: StrapPriority.Normal, note: 'Over mold in progress' },
    { step: 3, size: 'M', priority: StrapPriority.Normal, note: 'Over mold application' },
    { step: 4, size: 'L', priority: StrapPriority.High, note: 'Enclosure integration' },
    { step: 4, size: 'M', priority: StrapPriority.Normal, note: 'Enclosure fitting' },
    { step: 5, size: 'S', priority: StrapPriority.Normal, note: 'Bridge mold application' },
    { step: 5, size: 'L', priority: StrapPriority.Normal, note: 'Bridge mold curing' },
    { step: 6, size: 'M', priority: StrapPriority.High, note: 'PCB integration step', assignPCB: true },
    { step: 6, size: 'S', priority: StrapPriority.Normal, note: 'PCB assignment pending', assignPCB: true },
    { step: 7, size: 'L', priority: StrapPriority.Normal, note: 'Baseline testing in progress', assignPCB: true },
    { step: 7, size: 'M', priority: StrapPriority.High, note: 'Gain resistor swap', assignPCB: true },
    { step: 8, size: 'S', priority: StrapPriority.Normal, note: 'Stretch rig testing', assignPCB: true },
  ];

  for (let i = 0; i < inProgressConfigs.length; i++) {
    const config = inProgressConfigs[i];
    const day = String(15 + Math.floor(i / 3)).padStart(2, '0');
    const hour = String(8 + (i % 8)).padStart(2, '0');
    const startedAt = new Date(`2024-01-${day}T${hour}:00:00Z`);

    straps.push({
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow,
      status: StrapStatus.InProgress,
      priority: config.priority,
      currentStepIndex: config.step,
      size: config.size,
      pcbId: config.assignPCB ? getNextPCB() : undefined,
      components: preAllocateComponents(respirationWorkflow, config.size),
      stepHistory: generateStepHistory(respirationWorkflow, config.step, startedAt),
      productionNotes: config.note,
      assignedTo: technician?.id,
      startedAt,
      createdBy: technician?.id,
    });
  }

  // Blocked straps (5 straps)
  const blockedConfigs = [
    { step: 2, size: 'M', reason: 'Waiting for Elastosil FX10 restock - low inventory' },
    { step: 3, size: 'L', reason: 'Quality hold - mold inspection required' },
    { step: 4, size: 'S', reason: 'Enclosure shortage - awaiting delivery' },
    { step: 5, size: 'M', reason: 'Equipment maintenance - bridge mold station' },
    { step: 6, size: 'L', reason: 'No available PCBs in inventory', assignPCB: false },
  ];

  for (let i = 0; i < blockedConfigs.length; i++) {
    const config = blockedConfigs[i];
    const day = String(10 + i).padStart(2, '0');
    const startedAt = new Date(`2024-01-${day}T09:00:00Z`);

    straps.push({
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow,
      status: StrapStatus.Blocked,
      priority: StrapPriority.High,
      currentStepIndex: config.step,
      size: config.size,
      pcbId: config.assignPCB !== false && config.step >= 6 ? getNextPCB() : undefined,
      components: preAllocateComponents(respirationWorkflow, config.size),
      stepHistory: generateStepHistory(respirationWorkflow, config.step, startedAt),
      productionNotes: config.reason,
      assignedTo: technician?.id,
      startedAt,
      createdBy: technician?.id,
    });
  }

  // Testing straps (4 straps - at final QC stages)
  for (let i = 0; i < 4; i++) {
    const size = sizes[i % 3];
    const testDay = String(14 + i).padStart(2, '0');
    const startedAt = new Date(`2024-01-${testDay}T08:00:00Z`);

    straps.push({
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow,
      status: StrapStatus.Testing,
      priority: i === 0 ? StrapPriority.Urgent : StrapPriority.Normal,
      currentStepIndex: totalSteps - 1,
      size,
      pcbId: getNextPCB(),
      components: preAllocateComponents(respirationWorkflow, size),
      stepHistory: generateStepHistory(respirationWorkflow, totalSteps - 1, startedAt),
      productionNotes: `Final stretch rig testing - ${i === 0 ? 'Rush order' : 'Standard QC'}`,
      assignedTo: engineer?.id,
      startedAt,
      createdBy: technician?.id,
    });
  }

  // Complete straps (15 straps - finished production, various sizes)
  const completedSizes = ['S', 'S', 'S', 'S', 'S', 'M', 'M', 'M', 'M', 'M', 'M', 'L', 'L', 'L', 'L'];
  for (let i = 0; i < 15; i++) {
    const size = completedSizes[i];
    const completeDay = String(5 + Math.floor(i / 3)).padStart(2, '0');
    const startedAt = new Date(`2024-01-${completeDay}T08:00:00Z`);
    const completedAt = new Date(`2024-01-${completeDay}T16:00:00Z`);

    straps.push({
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow,
      status: StrapStatus.Complete,
      priority: StrapPriority.Normal,
      currentStepIndex: totalSteps,
      size,
      pcbId: getNextPCB(),
      components: preAllocateComponents(respirationWorkflow, size),
      stepHistory: generateStepHistory(respirationWorkflow, totalSteps, startedAt),
      productionNotes: 'Production complete - passed all QC checks',
      startedAt,
      completedAt,
      createdBy: technician?.id,
      completedBy: technician?.id,
    });
  }

  // Scrapped straps (2 straps)
  for (let i = 0; i < 2; i++) {
    const size = i === 0 ? 'M' : 'L';
    const scrapDay = String(8 + i).padStart(2, '0');
    const startedAt = new Date(`2024-01-${scrapDay}T09:00:00Z`);
    const scrappedAt = new Date(`2024-01-${scrapDay}T14:00:00Z`);

    straps.push({
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow,
      status: StrapStatus.Scrapped,
      priority: StrapPriority.Normal,
      currentStepIndex: i === 0 ? 3 : 5,
      size,
      components: preAllocateComponents(respirationWorkflow, size),
      stepHistory: generateStepHistory(respirationWorkflow, i === 0 ? 3 : 5, startedAt),
      productionNotes: i === 0 ? 'Scrapped - over mold defect, air bubbles' : 'Scrapped - bridge mold contamination',
      startedAt,
      scrappedAt,
      scrapReason: i === 0 ? 'Manufacturing defect - air bubbles in silicone' : 'Contamination during bridge mold',
      createdBy: technician?.id,
    });
  }

  // Shipped straps (1 strap)
  const shippedStartedAt = new Date('2024-01-03T08:00:00Z');
  const shippedCompletedAt = new Date('2024-01-03T16:00:00Z');
  straps.push({
    uid: getNextUID('RESP'),
    workflowId: respirationWorkflow.id,
    workflowVersion: respirationWorkflow.version,
    workflowSnapshot: respirationWorkflow,
    status: StrapStatus.Shipped,
    priority: StrapPriority.Normal,
    currentStepIndex: totalSteps,
    size: 'M',
    pcbId: getNextPCB(),
    components: preAllocateComponents(respirationWorkflow, 'M'),
    stepHistory: generateStepHistory(respirationWorkflow, totalSteps, shippedStartedAt),
    productionNotes: 'Shipped to customer - Order #ORD-2024-001',
    startedAt: shippedStartedAt,
    completedAt: shippedCompletedAt,
    createdBy: technician?.id,
    completedBy: technician?.id,
  });

  // ============================================================================
  // BLAST STRAPS (8 total)
  // ============================================================================
  const blastTotalSteps = (blastWorkflow.steps as any[]).length; // 13 steps

  // Blast - Queued (2)
  for (let i = 0; i < 2; i++) {
    straps.push({
      uid: getNextUID('BLAST'),
      workflowId: blastWorkflow.id,
      workflowVersion: blastWorkflow.version,
      workflowSnapshot: blastWorkflow,
      status: StrapStatus.Queued,
      priority: i === 0 ? StrapPriority.High : StrapPriority.Normal,
      currentStepIndex: 0,
      size: 'M', // Blast uses medium strap material
      components: preAllocateComponents(blastWorkflow, 'M'),
      stepHistory: [],
      productionNotes: 'Queued for Blast strap production',
      createdBy: technician?.id,
    });
  }

  // Blast - InProgress at various steps (3)
  const blastInProgress = [
    { step: 3, note: 'Over mold application' },
    { step: 7, note: 'UV cure in progress - 6 hour process' },
    { step: 10, note: 'Top plate fiber integration' },
  ];

  for (let i = 0; i < blastInProgress.length; i++) {
    const config = blastInProgress[i];
    const blastDay = String(14 + i).padStart(2, '0');
    const startedAt = new Date(`2024-01-${blastDay}T08:00:00Z`);

    straps.push({
      uid: getNextUID('BLAST'),
      workflowId: blastWorkflow.id,
      workflowVersion: blastWorkflow.version,
      workflowSnapshot: blastWorkflow,
      status: StrapStatus.InProgress,
      priority: StrapPriority.Normal,
      currentStepIndex: config.step,
      size: 'M',
      pcbId: config.step >= 5 ? getNextPCB() : undefined,
      components: preAllocateComponents(blastWorkflow, 'M'),
      stepHistory: generateStepHistory(blastWorkflow, config.step, startedAt),
      productionNotes: config.note,
      assignedTo: technician?.id,
      startedAt,
      createdBy: technician?.id,
    });
  }

  // Blast - Complete (3)
  for (let i = 0; i < 3; i++) {
    const blastCompleteStartDay = String(5 + i * 2).padStart(2, '0');
    const blastCompleteEndDay = String(6 + i * 2).padStart(2, '0');
    const startedAt = new Date(`2024-01-${blastCompleteStartDay}T08:00:00Z`);
    const completedAt = new Date(`2024-01-${blastCompleteEndDay}T16:00:00Z`);

    straps.push({
      uid: getNextUID('BLAST'),
      workflowId: blastWorkflow.id,
      workflowVersion: blastWorkflow.version,
      workflowSnapshot: blastWorkflow,
      status: StrapStatus.Complete,
      priority: StrapPriority.Normal,
      currentStepIndex: blastTotalSteps,
      size: 'M',
      pcbId: getNextPCB(),
      components: preAllocateComponents(blastWorkflow, 'M'),
      stepHistory: generateStepHistory(blastWorkflow, blastTotalSteps, startedAt),
      productionNotes: 'Blast strap complete - all QC passed',
      startedAt,
      completedAt,
      createdBy: technician?.id,
      completedBy: technician?.id,
    });
  }

  // ============================================================================
  // INTERNAL STRAPS (6 total)
  // ============================================================================
  const internalTotalSteps = (internalWorkflow.steps as any[]).length; // 6 steps

  // Internal - Queued (1)
  straps.push({
    uid: getNextUID('INT'),
    workflowId: internalWorkflow.id,
    workflowVersion: internalWorkflow.version,
    workflowSnapshot: internalWorkflow,
    status: StrapStatus.Queued,
    priority: StrapPriority.Normal,
    currentStepIndex: 0,
    size: 'M',
    components: preAllocateComponents(internalWorkflow, 'M'),
    stepHistory: [],
    productionNotes: 'Internal concept - queued for prototype build',
    createdBy: technician?.id,
  });

  // Internal - InProgress (2)
  const internalInProgress = [
    { step: 2, size: 'M', note: 'Gluing enclosure to strap' },
    { step: 4, size: 'L', note: 'PCB integration', assignPCB: true },
  ];

  for (let i = 0; i < internalInProgress.length; i++) {
    const config = internalInProgress[i];
    const intDay = String(15 + i).padStart(2, '0');
    const startedAt = new Date(`2024-01-${intDay}T09:00:00Z`);

    straps.push({
      uid: getNextUID('INT'),
      workflowId: internalWorkflow.id,
      workflowVersion: internalWorkflow.version,
      workflowSnapshot: internalWorkflow,
      status: StrapStatus.InProgress,
      priority: StrapPriority.High,
      currentStepIndex: config.step,
      size: config.size,
      pcbId: config.assignPCB ? getNextPCB() : undefined,
      components: preAllocateComponents(internalWorkflow, config.size),
      stepHistory: generateStepHistory(internalWorkflow, config.step, startedAt),
      productionNotes: config.note,
      assignedTo: engineer?.id,
      startedAt,
      createdBy: technician?.id,
    });
  }

  // Internal - Complete (3)
  const internalCompleteSizes = ['M', 'M', 'L'];
  for (let i = 0; i < 3; i++) {
    const size = internalCompleteSizes[i];
    const intCompleteDay = String(3 + i * 2).padStart(2, '0');
    const startedAt = new Date(`2024-01-${intCompleteDay}T09:00:00Z`);
    const completedAt = new Date(`2024-01-${intCompleteDay}T17:00:00Z`);

    straps.push({
      uid: getNextUID('INT'),
      workflowId: internalWorkflow.id,
      workflowVersion: internalWorkflow.version,
      workflowSnapshot: internalWorkflow,
      status: StrapStatus.Complete,
      priority: StrapPriority.Normal,
      currentStepIndex: internalTotalSteps,
      size,
      pcbId: getNextPCB(),
      components: preAllocateComponents(internalWorkflow, size),
      stepHistory: generateStepHistory(internalWorkflow, internalTotalSteps, startedAt),
      productionNotes: 'Internal concept prototype complete',
      startedAt,
      completedAt,
      createdBy: technician?.id,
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

  // Count by type for summary
  const respirationStraps = straps.filter(s => s.workflowId === respirationWorkflow.id);
  const blastStraps = straps.filter(s => s.workflowId === blastWorkflow.id);
  const internalStraps = straps.filter(s => s.workflowId === internalWorkflow.id);

  const countByStatus = (arr: typeof straps, status: StrapStatus) => arr.filter(s => s.status === status).length;

  console.log(`✓ Created ${straps.length} straps:`);
  console.log(`  - Respiration (${respirationStraps.length} total):`);
  console.log(`      Queued: ${countByStatus(respirationStraps, StrapStatus.Queued)}`);
  console.log(`      InProgress: ${countByStatus(respirationStraps, StrapStatus.InProgress)}`);
  console.log(`      Blocked: ${countByStatus(respirationStraps, StrapStatus.Blocked)}`);
  console.log(`      Testing: ${countByStatus(respirationStraps, StrapStatus.Testing)}`);
  console.log(`      Complete: ${countByStatus(respirationStraps, StrapStatus.Complete)}`);
  console.log(`      Scrapped: ${countByStatus(respirationStraps, StrapStatus.Scrapped)}`);
  console.log(`      Shipped: ${countByStatus(respirationStraps, StrapStatus.Shipped)}`);
  console.log(`  - Blast (${blastStraps.length} total):`);
  console.log(`      Queued: ${countByStatus(blastStraps, StrapStatus.Queued)}`);
  console.log(`      InProgress: ${countByStatus(blastStraps, StrapStatus.InProgress)}`);
  console.log(`      Complete: ${countByStatus(blastStraps, StrapStatus.Complete)}`);
  console.log(`  - Internal (${internalStraps.length} total):`);
  console.log(`      Queued: ${countByStatus(internalStraps, StrapStatus.Queued)}`);
  console.log(`      InProgress: ${countByStatus(internalStraps, StrapStatus.InProgress)}`);
  console.log(`      Complete: ${countByStatus(internalStraps, StrapStatus.Complete)}`);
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
      const totalDuration = strap.completedAt.getTime() - (strap.startedAt?.getTime() || strap.createdAt.getTime());

      await prisma.finishedStrap.create({
        data: {
          strapUid: strap.uid,
          completedAt: strap.completedAt,
          qualityVerifiedBy: technician.id,
          completionMetrics: {
            totalDurationMs: totalDuration,
            totalDurationHours: Math.round(totalDuration / 3600000 * 100) / 100,
            stepsCompleted: strap.currentStepIndex,
            efficiency: Math.round((95 + Math.random() * 5) * 100) / 100,
            qualityScore: Math.round((90 + Math.random() * 10) * 100) / 100,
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

  // Get product lines for linking
  const productLines = await prisma.productLine.findMany();
  const productLineMap = new Map(productLines.map(pl => [pl.name, pl.id]));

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
    // Respiration product line - tracking per size (target: 15 each)
    {
      productLine: 'Respiration',
      productLineId: productLineMap.get('Respiration'),
      targetCount: 15,
      currentCount: respirationS,
      trackingMode: TrackingMode.PER_SIZE,
      size: 'S',
      isActive: true,
    },
    {
      productLine: 'Respiration',
      productLineId: productLineMap.get('Respiration'),
      targetCount: 15,
      currentCount: respirationM,
      trackingMode: TrackingMode.PER_SIZE,
      size: 'M',
      isActive: true,
    },
    {
      productLine: 'Respiration',
      productLineId: productLineMap.get('Respiration'),
      targetCount: 15,
      currentCount: respirationL,
      trackingMode: TrackingMode.PER_SIZE,
      size: 'L',
      isActive: true,
    },
    // Blast product line - tracking total (target: 10)
    {
      productLine: 'Blast',
      productLineId: productLineMap.get('Blast'),
      targetCount: 10,
      currentCount: blastTotal,
      trackingMode: TrackingMode.TOTAL,
      size: '',
      isActive: true,
    },
    // Internal product line - tracking per size (target: 5 each)
    {
      productLine: 'Internal',
      productLineId: productLineMap.get('Internal'),
      targetCount: 5,
      currentCount: internalM,
      trackingMode: TrackingMode.PER_SIZE,
      size: 'M',
      isActive: true,
    },
    {
      productLine: 'Internal',
      productLineId: productLineMap.get('Internal'),
      targetCount: 5,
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
          size: item.size,
        },
      },
      update: {
        targetCount: item.targetCount,
        currentCount: item.currentCount,
        trackingMode: item.trackingMode,
        isActive: item.isActive,
        productLineId: item.productLineId,
      },
      create: item,
    });
  }

  console.log(`✓ Created ${standingInventoryItems.length} standing inventory items`);
  console.log(`  - Respiration: S=${respirationS}/${15}, M=${respirationM}/${15}, L=${respirationL}/${15}`);
  console.log(`  - Blast: ${blastTotal}/${10} (total)`);
  console.log(`  - Internal: M=${internalM}/${5}, L=${internalL}/${5}`);
}

/**
 * Main seed function
 */
async function main() {
  console.log('Starting database seed...\n');

  try {
    await seedUsers();
    await seedProductLines();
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
