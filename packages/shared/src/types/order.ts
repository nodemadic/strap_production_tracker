/**
 * Order Type Definitions
 * Story 5.1: Order Entry and Management
 */

// Order Status Enum (AC #2)
// Updated to include Allocated and Fulfilled states
export enum OrderStatus {
  Draft = 'Draft',              // Order created but not confirmed
  Confirmed = 'Confirmed',      // Order confirmed by customer
  Allocated = 'Allocated',      // Inventory allocated to order (NEW - AC #2)
  InProduction = 'InProduction', // Manufacturing in progress
  Fulfilled = 'Fulfilled',      // Manufacturing complete, ready to ship (NEW - AC #2)
  ReadyToShip = 'ReadyToShip',  // Packaged and ready for carrier pickup
  Shipped = 'Shipped',          // Shipped to customer
  Delivered = 'Delivered',      // Delivered to customer
  Cancelled = 'Cancelled',      // Order cancelled
}

// Customer Information (AC #1)
export interface Customer {
  name: string;
  email: string;
  company?: string;
}

// Order Item with Product Specifications (AC #1)
export interface OrderItem {
  productType: string;
  specifications: Record<string, any>;
  quantity: number;
  allocatedQuantity: number; // Tracks how many have been allocated
}

// Shipping Information (AC #2 - Shipped status)
export interface ShippingInfo {
  carrier: string;
  trackingNumber: string;
  shippedAt: Date;
  estimatedArrival: Date;
}

// Change History Entry for Audit Trail (AC #5)
export interface ChangeHistoryEntry {
  timestamp: Date;
  userId: string;
  userName: string;
  changedFields: string[];
  oldValues: Record<string, any>;
  newValues: Record<string, any>;
  reason?: string;
}

// Main Order Interface (AC: 1, 2, 5)
export interface Order {
  id: string;
  orderNumber: string;
  customer: Customer;
  items: OrderItem[];
  allocatedStraps: string[];
  status: OrderStatus;
  requestedDelivery: Date | null;
  estimatedDelivery: Date | null;  // Calculated lead time delivery date
  shippingInfo: ShippingInfo | null; // Shipping details for shipped status
  changeHistory: ChangeHistoryEntry[]; // Audit trail for modifications (AC #5)
  notes: string | null;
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
}

// Cancel Order DTO (AC #6)
export interface CancelOrderDTO {
  reason: string;
}

// Order List Filter Parameters (AC #7)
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
  estimatedLeadTime?: number; // Days until fulfillment possible
}

// Lead Time Calculation Response (AC #4)
export interface LeadTimeCalculation {
  estimatedDeliveryDate: Date;
  productionTimeline: {
    finishedInventory: number;
    inProduction: number;
    needsProduction: number;
    estimatedProductionDays: number;
  };
}
