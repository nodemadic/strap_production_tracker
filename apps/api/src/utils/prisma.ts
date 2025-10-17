/**
 * Prisma Client Singleton
 * Story 1.2: Database Schema and Migration System
 *
 * Initializes and exports a singleton instance of PrismaClient
 * to prevent multiple instances in development (hot reload)
 */

import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

/**
 * Create Prisma Client with appropriate logging based on environment
 */
const createPrismaClient = () => {
  const client = new PrismaClient({
    log: process.env.NODE_ENV === 'development'
      ? ['query', 'info', 'warn', 'error']
      : ['warn', 'error'],
  });

  return client;
};

/**
 * Singleton Prisma Client instance
 * In development, reuse the global instance to prevent connection issues
 */
export const prisma = global.prisma || createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

/**
 * Graceful shutdown handler
 * Ensures database connections are properly closed
 */
export const disconnectPrisma = async () => {
  await prisma.$disconnect();
};
