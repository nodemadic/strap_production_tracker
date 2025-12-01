/**
 * Prisma Client Singleton
 * Story 6.1: Enhanced for SQLite support
 *
 * Note: Prisma 6.x removed $use() middleware in favor of client extensions.
 * UUID generation is handled via @default(cuid()) in the SQLite schema.
 * For UUID format specifically, use crypto.randomUUID() in service layer.
 */

import { PrismaClient } from '@prisma/client';

// Create Prisma client with appropriate logging based on environment
export const prisma = new PrismaClient({
  log:
    process.env.NODE_ENV === 'development'
      ? ['error', 'warn']
      : ['error'],
});
