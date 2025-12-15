/**
 * Database Seed Script
 * Story 1.2: Database Schema and Migration System
 *
 * Creates comprehensive sample data for development and testing.
 * Each table is seeded with items in various states to support UI testing.
 *
 * Seed Data Summary:
 * - 4 users (Admin, Engineer, Technician, OrderManagement)
 * - 3 product lines (Respiration, Blast, Internal)
 * - 28 components across all categories (enclosures, PCBs, fibers, materials)
 * - 3 workflows (Respiration, Blast, Internal Concept) - all Published
 * - 65 PCBs with various statuses (Available, Flashed, InUse, Failed, Quarantined)
 * - 42+ straps across all stages (3 InProgress, 3 Blocked, plus Testing, Complete, Scrapped, Shipped)
 * - Finished strap records for completed straps
 * - 7 orders in all statuses (Draft, Confirmed, PartiallyAllocated, ReadyToShip, Shipped, Delivered, Cancelled)
 * - Standing inventory items with target/current counts
 * - Strap sign-out logs (signed out, returned, multiple cycles)
 * - Inventory adjustments (Recount, Consumption, Increment, Decrement)
 * - Inventory snapshots (historical records)
 * - Component compatibility rules (compatible, incompatible, expired)
 * - Workflow validations (full, dry-run, compatibility)
 * - Saved searches per user
 * - Standing inventory adjustments
 * - Audit logs (status changes, stock updates, logins)
 */

import { PrismaClient, UserRole, ComponentCategory, PCBStatus, TestStatus, StrapStatus, StrapPriority, WorkflowStatus, TrackingMode, SizeOption, OrderStatus, AdjustmentType, Prisma } from '@prisma/client';
import { getWorkflowDefinitions } from './seed-workflows';

const prisma = new PrismaClient();

/**
 * Seed Users
 */
async function seedUsers() {
  console.log('Seeding users...');

  // Users now use username as primary key (no passwordHash needed - auth via MockAuth/Cognito)
  const users = [
    {
      username: 'admin',
      email: 'admin@straptracker.local',
      name: 'Admin User',
      role: UserRole.Admin,
      isActive: true,
      preferences: { theme: 'light', notifications: true },
    },
    {
      username: 'engineer',
      email: 'engineer@straptracker.local',
      name: 'John Engineer',
      role: UserRole.Engineer,
      isActive: true,
      preferences: { theme: 'light', notifications: true },
    },
    {
      username: 'tech',
      email: 'tech@straptracker.local',
      name: 'Sarah Technician',
      role: UserRole.Technician,
      isActive: true,
      preferences: { theme: 'light', notifications: true },
    },
    {
      username: 'ordermgmt',
      email: 'ordermgmt@straptracker.local',
      name: 'Mike OrderMgmt',
      role: UserRole.OrderManagement,
      isActive: true,
      preferences: { theme: 'light', notifications: true },
    },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { username: user.username },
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
    where: { username: 'engineer' },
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
      createdBy: engineer?.username,
    },
    {
      name: 'Blast',
      code: 'BLST',
      sizeOption: SizeOption.ONE_SIZE,
      availableSizes: Prisma.DbNull,
      description: 'Blast monitoring straps for industrial applications',
      isActive: true,
      metadata: { category: 'industrial', priority: 'medium' },
      createdBy: engineer?.username,
    },
    {
      name: 'Internal',
      code: 'INTL',
      sizeOption: SizeOption.STANDARD,
      availableSizes: ['M', 'L'],
      description: 'Internal concept prototype straps for R&D testing',
      isActive: true,
      metadata: { category: 'prototype', priority: 'low' },
      createdBy: engineer?.username,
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
    where: { username: 'engineer' },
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
        createdBy: engineer.username,
        updatedBy: engineer.username,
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
        flashedBy: pcb.status !== PCBStatus.Unflashed ? technician.name : undefined,
        testedAt: pcb.testStatus !== TestStatus.Pending ? new Date('2024-01-10T10:00:00Z') : undefined,
        testedBy: pcb.testStatus !== TestStatus.Pending ? technician.name : undefined,
        createdBy: technician.name,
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
  // RESPIRATION STRAPS (28 total across all stages - 3 InProgress, 3 Blocked)
  // ============================================================================

  const totalSteps = (respirationWorkflow.steps as any[]).length; // 8 steps

  // InProgress straps at step 0 (2 straps - just started)
  // Note: Limited to 3 total InProgress straps for cleaner Kanban board demo
  const sizes = ['S', 'M', 'L'];
  for (let i = 0; i < 2; i++) {
    const size = sizes[i % 3];
    const day = String(20 + Math.floor(i / 3)).padStart(2, '0');
    const startedAt = new Date(`2024-01-${day}T08:00:00Z`);
    straps.push({
      uid: getNextUID('RESP'),
      workflowId: respirationWorkflow.id,
      workflowVersion: respirationWorkflow.version,
      workflowSnapshot: respirationWorkflow,
      status: StrapStatus.InProgress,
      priority: i < 1 ? StrapPriority.High : StrapPriority.Normal,
      currentStepIndex: 0,
      size,
      components: preAllocateComponents(respirationWorkflow, size),
      stepHistory: [],
      productionNotes: `Just started production - ${size} size strap`,
      assignedTo: technician?.username,
      startedAt,
      createdBy: technician?.username,
    });
  }

  // InProgress straps at various steps (1 strap - limited for cleaner Kanban board)
  const inProgressConfigs = [
    { step: 3, size: 'M', priority: StrapPriority.High, note: 'Over mold application', assignPCB: true },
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
      assignedTo: technician?.username,
      startedAt,
      createdBy: technician?.username,
    });
  }

  // Blocked straps (3 straps)
  const blockedConfigs = [
    { step: 2, size: 'M', reason: 'Waiting for Elastosil FX10 restock - low inventory' },
    { step: 4, size: 'S', reason: 'Enclosure shortage - awaiting delivery' },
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
      assignedTo: technician?.username,
      startedAt,
      createdBy: technician?.username,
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
      assignedTo: engineer?.username,
      startedAt,
      createdBy: technician?.username,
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
      createdBy: technician?.username,
      completedBy: technician?.username,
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
      createdBy: technician?.username,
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
    createdBy: technician?.username,
    completedBy: technician?.username,
  });

  // ============================================================================
  // BLAST STRAPS (8 total)
  // ============================================================================
  const blastTotalSteps = (blastWorkflow.steps as any[]).length; // 13 steps

  // Blast - InProgress at step 0 (2)
  for (let i = 0; i < 2; i++) {
    const blastStartDay = String(18 + i).padStart(2, '0');
    const startedAt = new Date(`2024-01-${blastStartDay}T08:00:00Z`);
    straps.push({
      uid: getNextUID('BLAST'),
      workflowId: blastWorkflow.id,
      workflowVersion: blastWorkflow.version,
      workflowSnapshot: blastWorkflow,
      status: StrapStatus.InProgress,
      priority: i === 0 ? StrapPriority.High : StrapPriority.Normal,
      currentStepIndex: 0,
      size: 'M', // Blast uses medium strap material
      components: preAllocateComponents(blastWorkflow, 'M'),
      stepHistory: [],
      productionNotes: 'Just started Blast strap production',
      assignedTo: technician?.username,
      startedAt,
      createdBy: technician?.username,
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
      assignedTo: technician?.username,
      startedAt,
      createdBy: technician?.username,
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
      createdBy: technician?.username,
      completedBy: technician?.username,
    });
  }

  // ============================================================================
  // INTERNAL STRAPS (6 total)
  // ============================================================================
  const internalTotalSteps = (internalWorkflow.steps as any[]).length; // 6 steps

  // Internal - InProgress at step 0 (1)
  const internalStartedAt = new Date('2024-01-19T09:00:00Z');
  straps.push({
    uid: getNextUID('INT'),
    workflowId: internalWorkflow.id,
    workflowVersion: internalWorkflow.version,
    workflowSnapshot: internalWorkflow,
    status: StrapStatus.InProgress,
    priority: StrapPriority.Normal,
    currentStepIndex: 0,
    size: 'M',
    components: preAllocateComponents(internalWorkflow, 'M'),
    stepHistory: [],
    productionNotes: 'Internal concept - just started prototype build',
    assignedTo: technician?.username,
    startedAt: internalStartedAt,
    createdBy: technician?.username,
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
      assignedTo: engineer?.username,
      startedAt,
      createdBy: technician?.username,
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
      createdBy: technician?.username,
      completedBy: technician?.username,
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
  console.log(`      InProgress: ${countByStatus(respirationStraps, StrapStatus.InProgress)}`);
  console.log(`      Blocked: ${countByStatus(respirationStraps, StrapStatus.Blocked)}`);
  console.log(`      Testing: ${countByStatus(respirationStraps, StrapStatus.Testing)}`);
  console.log(`      Complete: ${countByStatus(respirationStraps, StrapStatus.Complete)}`);
  console.log(`      Scrapped: ${countByStatus(respirationStraps, StrapStatus.Scrapped)}`);
  console.log(`      Shipped: ${countByStatus(respirationStraps, StrapStatus.Shipped)}`);
  console.log(`  - Blast (${blastStraps.length} total):`);
  console.log(`      InProgress: ${countByStatus(blastStraps, StrapStatus.InProgress)}`);
  console.log(`      Complete: ${countByStatus(blastStraps, StrapStatus.Complete)}`);
  console.log(`  - Internal (${internalStraps.length} total):`);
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
          qualityVerifiedBy: technician.username,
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
 * Seed Orders
 * Story 5.1: Order Entry and Management
 */
async function seedOrders() {
  console.log('Seeding orders...');

  // Get order management user
  const orderMgmt = await prisma.user.findFirst({
    where: { role: UserRole.OrderManagement },
  });

  // Get some completed straps to allocate to orders
  const completedStraps = await prisma.strap.findMany({
    where: { status: StrapStatus.Complete },
    take: 10,
  });

  const orders: Array<{
    orderNumber: string;
    customer: any;
    items: any;
    allocatedStraps: string[];
    status: OrderStatus;
    requestedDelivery: Date | null;
    shippingInfo: any;
    changeHistory: any[];
    notes: string | null;
    createdBy: string | undefined;
  }> = [
    // Draft order - just created, nothing allocated
    {
      orderNumber: 'ORD-2024-001',
      customer: {
        name: 'Acme Medical Devices',
        email: 'orders@acmemedical.com',
        phone: '+1-555-0101',
        address: {
          street: '123 Innovation Blvd',
          city: 'Boston',
          state: 'MA',
          zip: '02101',
          country: 'USA',
        },
      },
      items: [
        { productLine: 'Respiration', size: 'S', quantity: 5, allocated: 0 },
        { productLine: 'Respiration', size: 'M', quantity: 10, allocated: 0 },
        { productLine: 'Respiration', size: 'L', quantity: 5, allocated: 0 },
      ],
      allocatedStraps: [],
      status: OrderStatus.Draft,
      requestedDelivery: new Date('2024-03-15'),
      shippingInfo: null,
      changeHistory: [],
      notes: 'New customer - first order',
      createdBy: orderMgmt?.username,
    },
    // Confirmed order - confirmed but not yet allocated
    {
      orderNumber: 'ORD-2024-002',
      customer: {
        name: 'Global Health Systems',
        email: 'procurement@globalhealth.com',
        phone: '+1-555-0202',
        address: {
          street: '456 Healthcare Way',
          city: 'Chicago',
          state: 'IL',
          zip: '60601',
          country: 'USA',
        },
      },
      items: [
        { productLine: 'Respiration', size: 'M', quantity: 8, allocated: 0 },
        { productLine: 'Blast', size: null, quantity: 3, allocated: 0 },
      ],
      allocatedStraps: [],
      status: OrderStatus.Confirmed,
      requestedDelivery: new Date('2024-02-28'),
      shippingInfo: null,
      changeHistory: [
        {
          timestamp: new Date('2024-01-20T10:00:00Z').toISOString(),
          action: 'confirmed',
          performedBy: orderMgmt?.username,
          details: 'Order confirmed by customer',
        },
      ],
      notes: 'Priority customer - recurring orders',
      createdBy: orderMgmt?.username,
    },
    // Partially allocated order
    {
      orderNumber: 'ORD-2024-003',
      customer: {
        name: 'Research Institute of Technology',
        email: 'lab@rit.edu',
        phone: '+1-555-0303',
        address: {
          street: '789 Research Park',
          city: 'Rochester',
          state: 'NY',
          zip: '14623',
          country: 'USA',
        },
      },
      items: [
        { productLine: 'Respiration', size: 'S', quantity: 3, allocated: 2 },
        { productLine: 'Respiration', size: 'M', quantity: 4, allocated: 2 },
        { productLine: 'Internal', size: 'M', quantity: 2, allocated: 0 },
      ],
      allocatedStraps: completedStraps.slice(0, 4).map(s => s.uid),
      status: OrderStatus.PartiallyAllocated,
      requestedDelivery: new Date('2024-02-15'),
      shippingInfo: null,
      changeHistory: [
        {
          timestamp: new Date('2024-01-15T09:00:00Z').toISOString(),
          action: 'confirmed',
          performedBy: orderMgmt?.username,
          details: 'Order confirmed',
        },
        {
          timestamp: new Date('2024-01-18T14:00:00Z').toISOString(),
          action: 'allocation',
          performedBy: orderMgmt?.username,
          details: 'Allocated 4 straps',
        },
      ],
      notes: 'Academic research project',
      createdBy: orderMgmt?.username,
    },
    // Ready to ship order
    {
      orderNumber: 'ORD-2024-004',
      customer: {
        name: 'Military Defense Corp',
        email: 'supply@mildef.gov',
        phone: '+1-555-0404',
        address: {
          street: '101 Pentagon Drive',
          city: 'Arlington',
          state: 'VA',
          zip: '22202',
          country: 'USA',
        },
      },
      items: [
        { productLine: 'Blast', size: null, quantity: 2, allocated: 2 },
      ],
      allocatedStraps: completedStraps.slice(4, 6).map(s => s.uid),
      status: OrderStatus.ReadyToShip,
      requestedDelivery: new Date('2024-02-01'),
      shippingInfo: {
        carrier: 'FedEx',
        method: 'Express',
        trackingNumber: null,
        estimatedDelivery: new Date('2024-02-01'),
      },
      changeHistory: [
        {
          timestamp: new Date('2024-01-10T08:00:00Z').toISOString(),
          action: 'confirmed',
          performedBy: orderMgmt?.username,
          details: 'Priority order confirmed',
        },
        {
          timestamp: new Date('2024-01-12T11:00:00Z').toISOString(),
          action: 'allocation',
          performedBy: orderMgmt?.username,
          details: 'Fully allocated',
        },
        {
          timestamp: new Date('2024-01-15T16:00:00Z').toISOString(),
          action: 'ready',
          performedBy: orderMgmt?.username,
          details: 'QC passed, ready for shipment',
        },
      ],
      notes: 'Government contract - expedited handling',
      createdBy: orderMgmt?.username,
    },
    // Shipped order
    {
      orderNumber: 'ORD-2024-005',
      customer: {
        name: 'European Medical Partners',
        email: 'orders@eumedpartners.eu',
        phone: '+49-30-555-0505',
        address: {
          street: 'Gesundheitsstrasse 42',
          city: 'Berlin',
          state: '',
          zip: '10115',
          country: 'Germany',
        },
      },
      items: [
        { productLine: 'Respiration', size: 'M', quantity: 3, allocated: 3 },
      ],
      allocatedStraps: completedStraps.slice(6, 9).map(s => s.uid),
      status: OrderStatus.Shipped,
      requestedDelivery: new Date('2024-01-25'),
      shippingInfo: {
        carrier: 'DHL',
        method: 'International Express',
        trackingNumber: 'DHL1234567890',
        shippedAt: new Date('2024-01-20T09:00:00Z'),
        estimatedDelivery: new Date('2024-01-25'),
      },
      changeHistory: [
        {
          timestamp: new Date('2024-01-05T10:00:00Z').toISOString(),
          action: 'confirmed',
          performedBy: orderMgmt?.username,
          details: 'International order confirmed',
        },
        {
          timestamp: new Date('2024-01-15T14:00:00Z').toISOString(),
          action: 'shipped',
          performedBy: orderMgmt?.username,
          details: 'Shipped via DHL International',
        },
      ],
      notes: 'International shipment - customs docs attached',
      createdBy: orderMgmt?.username,
    },
    // Delivered order
    {
      orderNumber: 'ORD-2024-006',
      customer: {
        name: 'Pacific Rim Healthcare',
        email: 'supply@pacrimhealth.com',
        phone: '+1-808-555-0606',
        address: {
          street: '200 Aloha Blvd',
          city: 'Honolulu',
          state: 'HI',
          zip: '96813',
          country: 'USA',
        },
      },
      items: [
        { productLine: 'Respiration', size: 'L', quantity: 2, allocated: 2 },
      ],
      allocatedStraps: completedStraps.slice(9, 10).map(s => s.uid),
      status: OrderStatus.Delivered,
      requestedDelivery: new Date('2024-01-10'),
      shippingInfo: {
        carrier: 'UPS',
        method: 'Ground',
        trackingNumber: 'UPS9876543210',
        shippedAt: new Date('2024-01-05T08:00:00Z'),
        deliveredAt: new Date('2024-01-10T14:00:00Z'),
      },
      changeHistory: [
        {
          timestamp: new Date('2023-12-20T11:00:00Z').toISOString(),
          action: 'confirmed',
          performedBy: orderMgmt?.username,
          details: 'Order confirmed',
        },
        {
          timestamp: new Date('2024-01-05T08:00:00Z').toISOString(),
          action: 'shipped',
          performedBy: orderMgmt?.username,
          details: 'Shipped via UPS',
        },
        {
          timestamp: new Date('2024-01-10T14:00:00Z').toISOString(),
          action: 'delivered',
          performedBy: orderMgmt?.username,
          details: 'Delivery confirmed',
        },
      ],
      notes: 'Completed order',
      createdBy: orderMgmt?.username,
    },
    // Cancelled order
    {
      orderNumber: 'ORD-2024-007',
      customer: {
        name: 'Cancelled Corp',
        email: 'cancelled@example.com',
        phone: '+1-555-0707',
        address: {
          street: '999 Void Street',
          city: 'Nowhere',
          state: 'TX',
          zip: '00000',
          country: 'USA',
        },
      },
      items: [
        { productLine: 'Respiration', size: 'S', quantity: 10, allocated: 0 },
      ],
      allocatedStraps: [],
      status: OrderStatus.Cancelled,
      requestedDelivery: new Date('2024-03-01'),
      shippingInfo: null,
      changeHistory: [
        {
          timestamp: new Date('2024-01-08T09:00:00Z').toISOString(),
          action: 'created',
          performedBy: orderMgmt?.username,
          details: 'Order created',
        },
        {
          timestamp: new Date('2024-01-10T15:00:00Z').toISOString(),
          action: 'cancelled',
          performedBy: orderMgmt?.username,
          details: 'Customer requested cancellation - budget constraints',
        },
      ],
      notes: 'Cancelled by customer request',
      createdBy: orderMgmt?.username,
    },
  ];

  for (const order of orders) {
    await prisma.order.upsert({
      where: { orderNumber: order.orderNumber },
      update: {},
      create: order,
    });
  }

  // Count by status for summary
  const statusCounts = orders.reduce((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  console.log(`✓ Created ${orders.length} orders:`);
  Object.entries(statusCounts).forEach(([status, count]) => {
    console.log(`    ${status}: ${count}`);
  });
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
 * Seed Strap Sign-Out Logs
 * Story 5.7: Engineer Sign-Out System
 */
async function seedStrapSignOutLogs() {
  console.log('Seeding strap sign-out logs...');

  // Get engineer user
  const engineer = await prisma.user.findFirst({
    where: { role: UserRole.Engineer },
  });

  // Get some completed straps to create sign-out history
  const completedStraps = await prisma.strap.findMany({
    where: { status: StrapStatus.Complete },
    take: 6,
  });

  if (!engineer || completedStraps.length === 0) {
    console.log('⚠ Required data not found, skipping sign-out log seeding');
    return;
  }

  const signOutLogs: Array<{
    strapUid: string;
    action: string;
    performedBy: string;
    performedAt: Date;
    reason: string | null;
    expectedReturn: Date | null;
    notes: string | null;
  }> = [];

  // Strap 1: Currently signed out
  if (completedStraps[0]) {
    signOutLogs.push({
      strapUid: completedStraps[0].uid,
      action: 'SIGN_OUT',
      performedBy: engineer.username,
      performedAt: new Date('2024-01-20T09:00:00Z'),
      reason: 'Calibration testing in lab',
      expectedReturn: new Date('2024-01-27T17:00:00Z'),
      notes: 'Testing sensor accuracy with new calibration equipment',
    });

    // Update the finished strap record
    await prisma.finishedStrap.updateMany({
      where: { strapUid: completedStraps[0].uid },
      data: {
        isSignedOut: true,
        signedOutBy: engineer.username,
        signedOutAt: new Date('2024-01-20T09:00:00Z'),
        signOutReason: 'Calibration testing in lab',
        expectedReturnDate: new Date('2024-01-27T17:00:00Z'),
      },
    });
  }

  // Strap 2: Currently signed out (overdue)
  if (completedStraps[1]) {
    signOutLogs.push({
      strapUid: completedStraps[1].uid,
      action: 'SIGN_OUT',
      performedBy: engineer.username,
      performedAt: new Date('2024-01-10T10:00:00Z'),
      reason: 'Customer demo',
      expectedReturn: new Date('2024-01-15T17:00:00Z'),
      notes: 'Demo for potential large customer',
    });

    await prisma.finishedStrap.updateMany({
      where: { strapUid: completedStraps[1].uid },
      data: {
        isSignedOut: true,
        signedOutBy: engineer.username,
        signedOutAt: new Date('2024-01-10T10:00:00Z'),
        signOutReason: 'Customer demo',
        expectedReturnDate: new Date('2024-01-15T17:00:00Z'),
      },
    });
  }

  // Strap 3: Was signed out and returned
  if (completedStraps[2]) {
    signOutLogs.push(
      {
        strapUid: completedStraps[2].uid,
        action: 'SIGN_OUT',
        performedBy: engineer.username,
        performedAt: new Date('2024-01-05T08:00:00Z'),
        reason: 'Firmware update testing',
        expectedReturn: new Date('2024-01-07T17:00:00Z'),
        notes: 'Testing new firmware v2.2',
      },
      {
        strapUid: completedStraps[2].uid,
        action: 'SIGN_IN',
        performedBy: engineer.username,
        performedAt: new Date('2024-01-07T14:00:00Z'),
        reason: 'Testing completed',
        expectedReturn: null,
        notes: 'Firmware update successful, returned to inventory',
      }
    );
  }

  // Strap 4: Multiple sign-out/sign-in cycles
  if (completedStraps[3]) {
    signOutLogs.push(
      {
        strapUid: completedStraps[3].uid,
        action: 'SIGN_OUT',
        performedBy: engineer.username,
        performedAt: new Date('2023-12-15T09:00:00Z'),
        reason: 'Quality assurance testing',
        expectedReturn: new Date('2023-12-18T17:00:00Z'),
        notes: 'Initial QA batch testing',
      },
      {
        strapUid: completedStraps[3].uid,
        action: 'SIGN_IN',
        performedBy: engineer.username,
        performedAt: new Date('2023-12-17T16:00:00Z'),
        reason: 'QA complete',
        expectedReturn: null,
        notes: 'All tests passed',
      },
      {
        strapUid: completedStraps[3].uid,
        action: 'SIGN_OUT',
        performedBy: engineer.username,
        performedAt: new Date('2024-01-02T10:00:00Z'),
        reason: 'Field testing',
        expectedReturn: new Date('2024-01-05T17:00:00Z'),
        notes: 'Field durability testing',
      },
      {
        strapUid: completedStraps[3].uid,
        action: 'SIGN_IN',
        performedBy: engineer.username,
        performedAt: new Date('2024-01-04T15:00:00Z'),
        reason: 'Field test complete',
        expectedReturn: null,
        notes: 'Passed all field tests',
      }
    );
  }

  for (const log of signOutLogs) {
    await prisma.strapSignOutLog.create({
      data: log,
    });
  }

  console.log(`✓ Created ${signOutLogs.length} strap sign-out log entries`);
  console.log(`  - 2 straps currently signed out`);
  console.log(`  - 2 straps with complete sign-out/sign-in history`);
}

/**
 * Seed Inventory Adjustments
 * Story 4.5: Component inventory tracking
 */
async function seedInventoryAdjustments() {
  console.log('Seeding inventory adjustments...');

  const technician = await prisma.user.findFirst({
    where: { role: UserRole.Technician },
  });

  if (!technician) {
    console.log('⚠ Technician not found, skipping inventory adjustment seeding');
    return;
  }

  // Get some components for adjustments
  const components = await prisma.component.findMany({ take: 8 });

  const adjustments: Array<{
    componentId: string;
    adjustmentType: AdjustmentType;
    previousQuantity: number;
    newQuantity: number;
    quantityChange: number;
    reason: string;
    relatedStrapId: string | null;
    performedBy: string;
    performedAt: Date;
  }> = [];

  if (components[0]) {
    // Recount adjustment
    adjustments.push({
      componentId: components[0].id,
      adjustmentType: AdjustmentType.Recount,
      previousQuantity: 145,
      newQuantity: 150,
      quantityChange: 5,
      reason: 'Monthly inventory count - found additional units',
      relatedStrapId: null,
      performedBy: technician.username,
      performedAt: new Date('2024-01-15T08:00:00Z'),
    });
  }

  if (components[1]) {
    // Consumption during production
    adjustments.push({
      componentId: components[1].id,
      adjustmentType: AdjustmentType.Consumption,
      previousQuantity: 85,
      newQuantity: 80,
      quantityChange: -5,
      reason: 'Consumed during strap production',
      relatedStrapId: null,
      performedBy: technician.username,
      performedAt: new Date('2024-01-16T10:30:00Z'),
    });
  }

  if (components[2]) {
    // Increment - received shipment
    adjustments.push({
      componentId: components[2].id,
      adjustmentType: AdjustmentType.Increment,
      previousQuantity: 50,
      newQuantity: 100,
      quantityChange: 50,
      reason: 'Received shipment from supplier - PO#2024-001',
      relatedStrapId: null,
      performedBy: technician.username,
      performedAt: new Date('2024-01-10T14:00:00Z'),
    });
  }

  if (components[3]) {
    // Decrement - damaged goods
    adjustments.push({
      componentId: components[3].id,
      adjustmentType: AdjustmentType.Decrement,
      previousQuantity: 75,
      newQuantity: 72,
      quantityChange: -3,
      reason: 'Damaged during handling - marked as scrap',
      relatedStrapId: null,
      performedBy: technician.username,
      performedAt: new Date('2024-01-18T11:00:00Z'),
    });
  }

  if (components[4]) {
    // Multiple adjustments on same component
    adjustments.push(
      {
        componentId: components[4].id,
        adjustmentType: AdjustmentType.Consumption,
        previousQuantity: 500,
        newQuantity: 480,
        quantityChange: -20,
        reason: 'Fiber used in batch production',
        relatedStrapId: null,
        performedBy: technician.username,
        performedAt: new Date('2024-01-12T09:00:00Z'),
      },
      {
        componentId: components[4].id,
        adjustmentType: AdjustmentType.Increment,
        previousQuantity: 480,
        newQuantity: 600,
        quantityChange: 120,
        reason: 'Restocked from warehouse',
        relatedStrapId: null,
        performedBy: technician.username,
        performedAt: new Date('2024-01-14T15:00:00Z'),
      }
    );
  }

  for (const adj of adjustments) {
    await prisma.inventoryAdjustment.create({
      data: adj,
    });
  }

  console.log(`✓ Created ${adjustments.length} inventory adjustment records`);
}

/**
 * Seed Inventory Snapshots
 * Periodic inventory snapshots for audit trail
 */
async function seedInventorySnapshots() {
  console.log('Seeding inventory snapshots...');

  const admin = await prisma.user.findFirst({
    where: { role: UserRole.Admin },
  });

  if (!admin) {
    console.log('⚠ Admin not found, skipping inventory snapshot seeding');
    return;
  }

  // Get current component data for snapshots
  const components = await prisma.component.findMany();

  const snapshots = [
    {
      name: 'End of Year 2023 Inventory',
      description: 'Annual inventory count for fiscal year 2023',
      snapshotData: {
        capturedAt: new Date('2023-12-31T23:59:59Z').toISOString(),
        totalComponents: components.length,
        components: components.map(c => ({
          id: c.id,
          sku: c.sku,
          name: c.name,
          category: c.category,
          currentStock: Math.round(c.currentStock * 0.95), // Slightly different historical values
          reorderThreshold: c.reorderThreshold,
        })),
        summary: {
          totalValue: 45000.00,
          lowStockItems: 3,
          outOfStockItems: 0,
        },
      },
      createdAt: new Date('2023-12-31T23:59:59Z'),
      createdBy: admin.name,
    },
    {
      name: 'January 2024 Weekly Snapshot',
      description: 'Weekly inventory check - Week 1',
      snapshotData: {
        capturedAt: new Date('2024-01-07T17:00:00Z').toISOString(),
        totalComponents: components.length,
        components: components.slice(0, 10).map(c => ({
          id: c.id,
          sku: c.sku,
          name: c.name,
          category: c.category,
          currentStock: c.currentStock,
          reorderThreshold: c.reorderThreshold,
        })),
        summary: {
          totalValue: 47500.00,
          lowStockItems: 2,
          outOfStockItems: 0,
        },
      },
      createdAt: new Date('2024-01-07T17:00:00Z'),
      createdBy: admin.name,
    },
    {
      name: 'January 2024 Mid-Month Snapshot',
      description: 'Bi-weekly inventory verification',
      snapshotData: {
        capturedAt: new Date('2024-01-15T17:00:00Z').toISOString(),
        totalComponents: components.length,
        components: components.map(c => ({
          id: c.id,
          sku: c.sku,
          name: c.name,
          category: c.category,
          currentStock: c.currentStock,
          reorderThreshold: c.reorderThreshold,
        })),
        summary: {
          totalValue: 48200.00,
          lowStockItems: 1,
          outOfStockItems: 0,
        },
      },
      createdAt: new Date('2024-01-15T17:00:00Z'),
      createdBy: admin.name,
    },
  ];

  for (const snapshot of snapshots) {
    await prisma.inventorySnapshot.create({
      data: {
        ...snapshot,
        createdBy: snapshot.createdBy ?? 'System',
      },
    });
  }

  console.log(`✓ Created ${snapshots.length} inventory snapshots`);
}

/**
 * Seed Component Compatibility Rules
 * Story 1.4: Component compatibility matrix
 */
async function seedComponentCompatibility() {
  console.log('Seeding component compatibility rules...');

  const engineer = await prisma.user.findFirst({
    where: { role: UserRole.Engineer },
  });

  // Get components by SKU
  const components = await prisma.component.findMany();
  const bySku = new Map(components.map(c => [c.sku, c]));

  const compatibilityRules: Array<{
    componentAId: string;
    componentBId: string;
    isCompatible: boolean;
    notes: string | null;
    effectiveDate: Date | null;
    expiryDate: Date | null;
    createdBy: string | null;
  }> = [];

  // PCB-R505 compatible with R505 Enclosure
  const pcbR505 = bySku.get('PCB-R505');
  const encR505 = bySku.get('ENC-R505-V202');
  if (pcbR505 && encR505) {
    compatibilityRules.push({
      componentAId: pcbR505.id,
      componentBId: encR505.id,
      isCompatible: true,
      notes: 'Standard pairing for Respiration straps',
      effectiveDate: new Date('2024-01-01'),
      expiryDate: null,
      createdBy: engineer?.name ?? null,
    });
  }

  // PCB-B501 compatible with Blast Enclosure
  const pcbB501 = bySku.get('PCB-B501');
  const encBlast = bySku.get('ENC-R505-BLAST-V202');
  if (pcbB501 && encBlast) {
    compatibilityRules.push({
      componentAId: pcbB501.id,
      componentBId: encBlast.id,
      isCompatible: true,
      notes: 'Standard pairing for Blast straps',
      effectiveDate: new Date('2024-01-01'),
      expiryDate: null,
      createdBy: engineer?.name ?? null,
    });
  }

  // PCB-RT01 compatible with Internal Enclosure
  const pcbRT01 = bySku.get('PCB-RT01');
  const encInternal = bySku.get('ENC-RT01-INTERNAL');
  if (pcbRT01 && encInternal) {
    compatibilityRules.push({
      componentAId: pcbRT01.id,
      componentBId: encInternal.id,
      isCompatible: true,
      notes: 'Internal concept prototype pairing',
      effectiveDate: new Date('2024-01-01'),
      expiryDate: null,
      createdBy: engineer?.name ?? null,
    });
  }

  // Crystaltec fibers compatible with specific enclosures
  const fibCrys18 = bySku.get('FIB-CRYS-18MM');
  if (fibCrys18 && encR505) {
    compatibilityRules.push({
      componentAId: fibCrys18.id,
      componentBId: encR505.id,
      isCompatible: true,
      notes: '1.8mm fiber optimal for R505 enclosure routing',
      effectiveDate: new Date('2024-01-01'),
      expiryDate: null,
      createdBy: engineer?.name ?? null,
    });
  }

  // Incompatible pairing example
  const pcbR504 = bySku.get('PCB-R504');
  if (pcbR504 && encBlast) {
    compatibilityRules.push({
      componentAId: pcbR504.id,
      componentBId: encBlast.id,
      isCompatible: false,
      notes: 'Legacy R504 PCB not compatible with Blast enclosure form factor',
      effectiveDate: new Date('2024-01-01'),
      expiryDate: null,
      createdBy: engineer?.name ?? null,
    });
  }

  // Expired compatibility (was compatible but no longer)
  const pcbB4D = bySku.get('PCB-B4D');
  if (pcbB4D && encBlast) {
    compatibilityRules.push({
      componentAId: pcbB4D.id,
      componentBId: encBlast.id,
      isCompatible: true,
      notes: 'Legacy pairing - phasing out by end of Q1',
      effectiveDate: new Date('2023-01-01'),
      expiryDate: new Date('2024-03-31'),
      createdBy: engineer?.name ?? null,
    });
  }

  for (const rule of compatibilityRules) {
    await prisma.componentCompatibility.upsert({
      where: {
        componentAId_componentBId: {
          componentAId: rule.componentAId,
          componentBId: rule.componentBId,
        },
      },
      update: {},
      create: rule,
    });
  }

  console.log(`✓ Created ${compatibilityRules.length} component compatibility rules`);
}

/**
 * Seed Workflow Validations
 * Story 3.5: Workflow library and validation
 */
async function seedWorkflowValidations() {
  console.log('Seeding workflow validations...');

  const engineer = await prisma.user.findFirst({
    where: { role: UserRole.Engineer },
  });

  if (!engineer) {
    console.log('⚠ Engineer not found, skipping workflow validation seeding');
    return;
  }

  const workflows = await prisma.workflow.findMany();

  const validations: Array<{
    workflowId: string;
    workflowVersion: number;
    validationType: string;
    result: string;
    errors: any;
    warnings: any;
    executionLog: any;
    performanceMetrics: any;
    performedAt: Date;
    performedBy: string;
  }> = [];

  for (const workflow of workflows) {
    // Full validation - passed
    validations.push({
      workflowId: workflow.id,
      workflowVersion: workflow.version,
      validationType: 'full',
      result: 'passed',
      errors: [],
      warnings: [],
      executionLog: {
        steps: (workflow.steps as any[]).map((s, i) => ({
          stepNumber: i + 1,
          name: s.name,
          validated: true,
          componentsChecked: true,
        })),
      },
      performanceMetrics: {
        totalValidationTimeMs: 1250,
        stepsValidated: (workflow.steps as any[]).length,
        componentsVerified: 15,
      },
      performedAt: new Date('2024-01-05T10:00:00Z'),
      performedBy: engineer.username,
    });

    // Dry-run validation
    validations.push({
      workflowId: workflow.id,
      workflowVersion: workflow.version,
      validationType: 'dry-run',
      result: 'passed',
      errors: [],
      warnings: [
        'Some optional components have low stock levels',
      ],
      executionLog: {
        simulatedSteps: (workflow.steps as any[]).length,
        estimatedDuration: '4.5 hours',
        resourcesRequired: {
          pcbs: 1,
          enclosures: 1,
          fibers: 1,
          materials: 5,
        },
      },
      performanceMetrics: {
        simulationTimeMs: 850,
        memoryUsedMb: 45,
      },
      performedAt: new Date('2024-01-06T14:00:00Z'),
      performedBy: engineer.username,
    });

    // Compatibility check
    validations.push({
      workflowId: workflow.id,
      workflowVersion: workflow.version,
      validationType: 'compatibility',
      result: 'passed',
      errors: [],
      warnings: [],
      executionLog: null,
      performanceMetrics: {
        compatibilityChecks: 25,
        validationTimeMs: 320,
      },
      performedAt: new Date('2024-01-07T09:00:00Z'),
      performedBy: engineer.username,
    });
  }

  for (const validation of validations) {
    await prisma.workflowValidation.create({
      data: validation,
    });
  }

  console.log(`✓ Created ${validations.length} workflow validations (${validations.length / workflows.length} per workflow)`);
}

/**
 * Seed Saved Searches
 * Story 5.3: Advanced Component Search
 */
async function seedSavedSearches() {
  console.log('Seeding saved searches...');

  const users = await prisma.user.findMany();

  const savedSearches: Array<{
    username: string;
    name: string;
    filters: any;
  }> = [];

  // Find specific users
  const engineer = users.find(u => u.role === UserRole.Engineer);
  const technician = users.find(u => u.role === UserRole.Technician);
  const admin = users.find(u => u.role === UserRole.Admin);

  if (engineer) {
    savedSearches.push(
      {
        username: engineer.username,
        name: 'Low Stock PCBs',
        filters: {
          componentFilters: ['PCB'],
          stockFilters: ['low-stock'],
          statusFilters: ['active'],
        },
      },
      {
        username: engineer.username,
        name: 'Respiration Components',
        filters: {
          componentFilters: ['PCB', 'Enclosure', 'Fiber'],
          subCategoryFilters: ['Respiration'],
          statusFilters: ['active'],
        },
      },
      {
        username: engineer.username,
        name: 'All Active Fibers',
        filters: {
          componentFilters: ['Fiber'],
          statusFilters: ['active'],
        },
      }
    );
  }

  if (technician) {
    savedSearches.push(
      {
        username: technician.username,
        name: 'Available Materials',
        filters: {
          componentFilters: ['Material'],
          stockFilters: ['in-stock'],
          statusFilters: ['active'],
        },
      },
      {
        username: technician.username,
        name: 'Blast Production Kit',
        filters: {
          componentFilters: ['PCB', 'Enclosure', 'Material'],
          subCategoryFilters: ['Blast'],
          statusFilters: ['active'],
        },
      }
    );
  }

  if (admin) {
    savedSearches.push(
      {
        username: admin.username,
        name: 'Reorder Alert Items',
        filters: {
          stockFilters: ['below-reorder'],
          statusFilters: ['active'],
        },
      },
      {
        username: admin.username,
        name: 'All Components Overview',
        filters: {
          componentFilters: [],
          statusFilters: ['active', 'inactive'],
        },
      }
    );
  }

  for (const search of savedSearches) {
    await prisma.savedSearch.upsert({
      where: {
        username_name: {
          username: search.username,
          name: search.name,
        },
      },
      update: {},
      create: search,
    });
  }

  console.log(`✓ Created ${savedSearches.length} saved searches`);
}

/**
 * Seed Standing Inventory Adjustments
 * Story 4.5.4: Standing Inventory audit trail
 */
async function seedStandingInventoryAdjustments() {
  console.log('Seeding standing inventory adjustments...');

  const admin = await prisma.user.findFirst({
    where: { role: UserRole.Admin },
  });

  if (!admin) {
    console.log('⚠ Admin not found, skipping standing inventory adjustment seeding');
    return;
  }

  const inventoryItems = await prisma.standingInventory.findMany();
  const adminName = admin.name ?? 'System';

  const adjustments: Array<{
    inventoryId: string;
    previousCount: number;
    newCount: number;
    adjustedBy: string;
    adjustedAt: Date;
    reason: string | null;
  }> = [];

  for (const item of inventoryItems) {
    // Initial setup adjustment
    adjustments.push({
      inventoryId: item.id,
      previousCount: 0,
      newCount: item.currentCount,
      adjustedBy: adminName,
      adjustedAt: new Date('2024-01-01T09:00:00Z'),
      reason: 'Initial standing inventory setup',
    });

    // Simulate a target change
    if (item.productLine === 'Respiration') {
      adjustments.push({
        inventoryId: item.id,
        previousCount: item.currentCount,
        newCount: item.currentCount + 2,
        adjustedBy: adminName,
        adjustedAt: new Date('2024-01-10T14:00:00Z'),
        reason: 'Production completed - added to standing inventory',
      });
    }
  }

  for (const adj of adjustments) {
    await prisma.standingInventoryAdjustment.create({
      data: adj,
    });
  }

  console.log(`✓ Created ${adjustments.length} standing inventory adjustments`);
}

/**
 * Seed Audit Logs
 * General audit trail for system activity
 */
async function seedAuditLogs() {
  console.log('Seeding audit logs...');

  const users = await prisma.user.findMany();
  const straps = await prisma.strap.findMany({ take: 5 });
  const components = await prisma.component.findMany({ take: 3 });
  const workflows = await prisma.workflow.findMany({ take: 2 });

  const auditLogs: Array<{
    entityType: string;
    entityId: string;
    action: string;
    changes: any;
    userId: string | null;
    createdAt: Date;
  }> = [];

  // Strap status changes
  for (const strap of straps) {
    auditLogs.push({
      entityType: 'strap',
      entityId: strap.uid,
      action: 'status_change',
      changes: {
        field: 'status',
        oldValue: 'Queued',
        newValue: strap.status,
        timestamp: strap.startedAt?.toISOString() || strap.createdAt.toISOString(),
      },
      userId: users[0]?.name ?? null,
      createdAt: strap.startedAt || strap.createdAt,
    });
  }

  // Component stock updates
  for (const component of components) {
    auditLogs.push({
      entityType: 'component',
      entityId: component.id,
      action: 'stock_update',
      changes: {
        field: 'currentStock',
        oldValue: component.currentStock - 10,
        newValue: component.currentStock,
        reason: 'Inventory recount',
      },
      userId: users[1]?.name ?? null,
      createdAt: new Date('2024-01-15T11:00:00Z'),
    });
  }

  // Workflow publications
  for (const workflow of workflows) {
    auditLogs.push({
      entityType: 'workflow',
      entityId: workflow.id,
      action: 'publish',
      changes: {
        field: 'status',
        oldValue: 'Draft',
        newValue: 'Published',
        version: workflow.version,
      },
      userId: users[0]?.name ?? null,
      createdAt: new Date('2024-01-05T10:00:00Z'),
    });
  }

  // User login events
  for (const user of users.slice(0, 3)) {
    auditLogs.push({
      entityType: 'user',
      entityId: user.username,
      action: 'login',
      changes: {
        event: 'successful_login',
        ipAddress: '192.168.1.100',
        userAgent: 'Mozilla/5.0',
      },
      userId: user.name,
      createdAt: new Date('2024-01-20T08:30:00Z'),
    });
  }

  for (const log of auditLogs) {
    await prisma.auditLog.create({
      data: log,
    });
  }

  console.log(`✓ Created ${auditLogs.length} audit log entries`);
}

/**
 * Main seed function
 */
async function main() {
  console.log('Starting database seed...\n');

  try {
    // Core entities
    await seedUsers();
    await seedProductLines();
    await seedComponents();
    await seedWorkflows();
    await seedPCBs();
    await seedStraps();
    await seedFinishedStraps();

    // Orders (depends on straps)
    await seedOrders();

    // Standing inventory (depends on straps)
    await seedStandingInventory();

    // Sign-out logs (depends on finished straps)
    await seedStrapSignOutLogs();

    // Inventory tracking
    await seedInventoryAdjustments();
    await seedInventorySnapshots();

    // Component compatibility
    await seedComponentCompatibility();

    // Workflow validations
    await seedWorkflowValidations();

    // User saved searches
    await seedSavedSearches();

    // Standing inventory adjustments
    await seedStandingInventoryAdjustments();

    // Audit logs (depends on all entities)
    await seedAuditLogs();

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
