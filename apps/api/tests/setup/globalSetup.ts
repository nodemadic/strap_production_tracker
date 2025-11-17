/**
 * Jest Global Setup
 * Runs once before all test suites
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export default async function globalSetup() {
  console.log('\n🧪 Jest Global Setup: Initializing test database...\n');

  try {
    // Ensure database connection is working
    await prisma.$connect();
    console.log('✅ Database connection established');

    // Run migrations if needed (ensures schema is up to date)
    // Note: Migrations should already be applied in Docker startup
    // This is just a connection test

    await prisma.$disconnect();
  } catch (error) {
    console.error('❌ Global setup failed:', error);
    throw error;
  }
}
