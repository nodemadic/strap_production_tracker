/**
 * Story 4.5.4: Standing Inventory Types
 * Shared types for standing inventory management between frontend and backend
 */

// Tracking mode enum - matches Prisma enum
export enum TrackingMode {
  TOTAL = 'TOTAL',
  PER_SIZE = 'PER_SIZE'
}

// Standing Inventory interface
export interface StandingInventory {
  id: string;
  productLine: string;
  targetCount: number;
  currentCount: number;
  trackingMode: TrackingMode;
  size: string | null;
  isActive: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
  adjustments?: StandingInventoryAdjustment[];
}

// Standing Inventory Adjustment interface
export interface StandingInventoryAdjustment {
  id: string;
  inventoryId: string;
  previousCount: number;
  newCount: number;
  adjustedBy: string;
  adjustedAt: string | Date;
  reason: string | null;
  adjuster?: {
    id: string;
    name: string;
    email: string;
  };
}

// Request types for API calls
export interface CreateStandingInventoryRequest {
  productLine: string;
  targetCount: number;
  trackingMode: TrackingMode;
  size?: string;
}

export interface UpdateStandingInventoryRequest {
  currentCount?: number;
  targetCount?: number;
  reason?: string;
}

export interface StandingInventoryAdjustRequest {
  delta: number;
  reason: string;
}

// Response types
export interface StandingInventoryResponse {
  success: boolean;
  data?: StandingInventory;
  error?: string;
}

export interface StandingInventoryListResponse {
  success: boolean;
  data?: StandingInventory[];
  error?: string;
}

// Query filter types
export interface StandingInventoryFilters {
  productLine?: string;
  isActive?: boolean;
}