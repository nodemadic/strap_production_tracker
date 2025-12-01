// Shared types and utilities for Strap Production Tracker
// Full implementation in Story 1.2

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export type Environment = 'development' | 'production' | 'test';

// Export types
export * from './types';

// Export schemas
export * from './schemas/strap.schema';

// Export utilities
export * from './utils';
