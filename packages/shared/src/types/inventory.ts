/**
 * Inventory-related types shared between frontend and backend
 */

export type AdjustmentType = 'Increment' | 'Decrement' | 'Recount' | 'Consumption';

export interface InventoryAdjustment {
  id: string;
  componentId: string;
  adjustmentType: AdjustmentType;
  previousQuantity: number;
  newQuantity: number;
  quantityChange: number;
  reason: string;
  relatedStrapId?: string;
  performedAt: Date;
  performedBy: string;
}

export interface SnapshotComponentData {
  componentId: string;
  sku: string;
  name: string;
  currentStock: number;
  reorderThreshold: number;
}

export interface SnapshotData {
  snapshotDate: Date;
  components: SnapshotComponentData[];
}

export interface InventorySnapshot {
  id: string;
  name: string;
  description?: string;
  snapshotData: SnapshotData;
  createdAt: Date;
  createdBy: string;
}

// Request/Response DTOs
export interface AdjustInventoryRequest {
  adjustmentType: AdjustmentType;
  quantity: number;
  reason: string;
}

export interface BulkAdjustmentItem {
  componentId: string;
  adjustmentType: AdjustmentType;
  quantity: number;
  reason: string;
}

export interface BulkAdjustmentRequest {
  adjustments: BulkAdjustmentItem[];
}

export interface BulkAdjustmentResult {
  success: boolean;
  componentId: string;
  data?: any; // Component data if success
  error?: string;
}

export interface BulkAdjustmentResponse {
  results: BulkAdjustmentResult[];
}

export interface CreateSnapshotRequest {
  name: string;
  description?: string;
}

export interface InventoryLevel {
  id: string;
  sku: string;
  name: string;
  category: string;
  currentStock: number;
  reorderThreshold: number;
  stockVariance: number;
  unitOfMeasure: string;
}

export interface AdjustmentHistoryFilters {
  componentId?: string;
  startDate?: string;
  endDate?: string;
  userId?: string;
  page?: number;
  limit?: number;
}

export interface InventoryLevelsFilters {
  category?: string;
  lowStock?: boolean;
  includeInactive?: boolean;
}
