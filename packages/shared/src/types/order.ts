/**
 * Order Type Definitions
 * Story 5.1: Order Entry and Management
 * Story 5.2: Inventory Allocation to Orders
 */

// Order Status Enum (AC #2)
export enum OrderStatus {
  Draft = 'Draft',                        // Order created but not confirmed
  Confirmed = 'Confirmed',                // Order confirmed by customer
  PartiallyAllocated = 'PartiallyAllocated', // Some inventory allocated to order
  ReadyToShip = 'ReadyToShip',            // Fully allocated, ready for shipping
  Shipped = 'Shipped',                    // Shipped to customer
  Delivered = 'Delivered',                // Delivered to customer
  Cancelled = 'Cancelled',                // Order cancelled
}

// Customer Information (AC #1)
export interface Customer {
  name: string;
  email?: string;
  company?: string;
}

// Workflow Version Mode for Order Items (Story 5.2)
export type WorkflowVersionMode = 'inherit' | 'specific' | 'any';

// Order Item with Product Specifications (AC #1, Story 5.2)
export interface OrderItem {
  productType: string;
  specifications: Record<string, any>;
  quantity: number;
  allocatedQuantity: number; // Tracks how many have been allocated
  // Story 5.2: Workflow version constraint fields
  workflowVersionMode: WorkflowVersionMode;
  workflowVersionRequired: string | null;
}

// Shipping Information (AC #2 - Shipped status)
export interface ShippingInfo {
  carrier: string;
  trackingNumber: string;
  shippedAt: Date;
  estimatedArrival: Date;
}

// Change History Entry for Audit Trail (AC #4)
export interface ChangeHistoryEntry {
  timestamp: Date;
  userId: string;
  userName: string;
  changedFields: string[];
  oldValues: Record<string, any>;
  newValues: Record<string, any>;
  reason?: string;
}

// Main Order Interface (AC: 1, 2, 4, Story 5.2)
export interface Order {
  id: string;
  orderNumber: string;
  customer: Customer;
  items: OrderItem[];
  allocatedStraps: string[];
  status: OrderStatus;
  requestedDelivery: Date | null;
  shippingInfo: ShippingInfo | null; // Shipping details for shipped status
  changeHistory: ChangeHistoryEntry[]; // Audit trail for modifications (AC #4)
  notes: string | null;
  // Story 5.2: Workflow version constraint at order level
  workflowVersionDefault: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
}

// DTOs for API operations

// Create Order DTO (AC #1)
export interface CreateOrderDTO {
  customer: Customer;
  items: OrderItem[];
  requestedDelivery: Date;
  notes?: string;
}

// Update Order DTO (AC #5)
export interface UpdateOrderDTO {
  customer?: Customer;
  items?: OrderItem[];
  requestedDelivery?: Date;
  notes?: string;
  status?: OrderStatus;
  reason?: string; // Optional reason for change history
}

// Cancel Order DTO (AC #5)
export interface CancelOrderDTO {
  reason: string;
}

// Order List Filter Parameters (AC #6)
export interface OrderFilterParams {
  status?: OrderStatus;
  customer?: string;      // Search by customer name or email
  fromDate?: Date;        // Filter by requested delivery date range
  toDate?: Date;
  page?: number;
  limit?: number;
}

// Inventory Availability Response (AC #3)
export interface InventoryAvailability {
  available: boolean;
  missingItems: {
    productType: string;
    requested: number;
    available: number;
    shortfall: number;
  }[];
}

// ============================================================================
// Story 5.2: Inventory Allocation Types
// ============================================================================

// Allocation History Entry for Audit Trail (AC #6)
export interface AllocationHistoryEntry {
  id: string;
  timestamp: Date;
  action: 'allocate' | 'deallocate';
  strapUid: string;
  orderItemIndex: number;
  performedBy: string;
  performedByName: string;
  reason?: string; // Required for de-allocation
}

// Available Strap (eligible for allocation) (AC #1)
export interface AvailableStrap {
  uid: string;
  size: string | null;
  productLine: string; // From workflowSnapshot.productLine
  workflowId: string;
  workflowVersion: number;
  completedAt: Date;
  priority: 'Low' | 'Normal' | 'High' | 'Urgent';
  pcbSerialNumber: string | null;
}

// Allocation Request DTO (AC #1, #2)
export interface AllocationRequest {
  strapUids: string[];
  orderItemIndex: number;
}

// De-allocation Request DTO (AC #5, #6)
export interface DeallocationRequest {
  strapUids: string[];
  reason: string;
}

// Auto-allocation Strategy (AC #2)
export type AllocationStrategy = 'fifo' | 'priority';

// Auto-allocation Request DTO (AC #2)
export interface AutoAllocationRequest {
  strategy: AllocationStrategy;
  orderItemIndex?: number; // Optional: allocate for specific item only
}

// Allocation Result (AC #3)
export interface AllocationResult {
  success: boolean;
  allocatedCount: number;
  failedUids: string[]; // UIDs that couldn't be allocated (already taken, etc.)
  order: Order;
}

// Available Straps Query Params (AC #1)
export interface AvailableStrapsQuery {
  orderItemIndex: number;
  sortBy?: 'completedAt' | 'priority';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

// ============================================================================
// Story 5.6: Kanban Enhancements - AC #9 (Demand-based Strap Queuing)
// ============================================================================

/** Demand information per workflow and size */
export interface DemandByWorkflow {
  workflowId: string;
  workflowName: string;
  productLine: string;
  size: string | null; // Size specification (S, M, L, N/A, or null for any)
  totalRequested: number;
  currentlyAllocated: number;
  availableFinished: number;
  shortfall: number;
}

/** Response from GET /orders/unmet-demand */
export interface UnmetOrderDemand {
  demandByWorkflow: DemandByWorkflow[];
  totalShortfall: number;
  generatedAt: Date;
}

/** Request for POST /straps/batch-queue */
export interface BatchQueueStrapsRequest {
  workflowId: string;
  quantity: number;
  priority?: 'Normal' | 'High' | 'Urgent';
  notes?: string;
  size?: string | null; // Size specification for the straps to queue
}

/** Response from POST /straps/batch-queue */
export interface BatchQueueStrapsResponse {
  queuedCount: number;
  strapUids: string[];
  workflowName: string;
}
