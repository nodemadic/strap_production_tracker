/**
 * Example validation schemas for testing
 * This file demonstrates the pattern for creating Zod validation schemas
 */

import { z } from 'zod';

/**
 * Example schema for testing validation middleware
 */
export const exampleSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name must be less than 100 characters'),
  email: z.string().email('Invalid email address'),
  age: z.number().int('Age must be an integer').min(0, 'Age must be positive').optional(),
});

export type ExampleInput = z.infer<typeof exampleSchema>;
