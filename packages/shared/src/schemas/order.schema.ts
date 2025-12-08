/**
 * Order Validation Schemas
 * Story 5.1: Order Entry and Management
 * Story 5.2: Inventory Allocation to Orders
 *
 * Shared between frontend form validation and backend request validation
 */

import { z } from 'zod';
import { OrderStatus } from '../types/order';

// Workflow Version Mode Schema (Story 5.2)
export const WorkflowVersionModeSchema = z.enum(['inherit', 'specific', 'any']);

// Customer Schema (AC #1)
export const CustomerSchema = z.object({
  name: z.string().min(1, { message: 'Customer name is required' }).max(200, { message: 'Name must not exceed 200 characters' }),
  email: z.string().email({ message: 'Valid email is required' }).max(255, { message: 'Email must not exceed 255 characters' }).optional(),
  company: z.string().max(200, { message: 'Company name must not exceed 200 characters' }).optional(),
});

// OrderItem Schema (AC #1, Story 5.2)
export const OrderItemSchema = z.object({
  productType: z.string().min(1, { message: 'Product type is required' }).max(100, { message: 'Product type must not exceed 100 characters' }),
  specifications: z.record(z.any()),
  quantity: z.coerce.number()
    .int({ message: 'Quantity must be an integer' })
    .min(1, { message: 'Quantity must be at least 1' })
    .max(10000, { message: 'Quantity cannot exceed 10000' }),
  allocatedQuantity: z.coerce.number()
    .int({ message: 'Allocated quantity must be an integer' })
    .min(0, { message: 'Allocated quantity cannot be negative' })
    .default(0),
  // Story 5.2: Workflow version constraint fields
  workflowVersionMode: WorkflowVersionModeSchema.default('inherit'),
  workflowVersionRequired: z.string().max(100).nullable().default(null),
});

// ShippingInfo Schema (AC #2)
export const ShippingInfoSchema = z.object({
  carrier: z.string().min(1, { message: 'Carrier is required' }).max(100, { message: 'Carrier name must not exceed 100 characters' }),
  trackingNumber: z.string().min(1, { message: 'Tracking number is required' }).max(100, { message: 'Tracking number must not exceed 100 characters' }),
  shippedAt: z.coerce.date(),
  estimatedArrival: z.coerce.date(),
});

// Create Order Schema (AC #1)
export const CreateOrderSchema = z.object({
  customer: CustomerSchema,
  items: z.array(OrderItemSchema).min(1, { message: 'At least one item is required' }),
  requestedDelivery: z.coerce.date(),
  notes: z.string().max(2000, { message: 'Notes must not exceed 2000 characters' }).optional(),
}).refine(
  (data) => {
    // Validate that requested delivery is in the future
    const now = new Date();
    now.setHours(0, 0, 0, 0); // Start of today
    return data.requestedDelivery >= now;
  },
  { message: 'Requested delivery date must be today or in the future', path: ['requestedDelivery'] }
);

// Update Order Schema (AC #5)
export const UpdateOrderSchema = z.object({
  customer: CustomerSchema.optional(),
  items: z.array(OrderItemSchema).min(1, { message: 'At least one item is required' }).optional(),
  requestedDelivery: z.coerce.date().optional(),
  notes: z.string().max(2000, { message: 'Notes must not exceed 2000 characters' }).optional(),
  status: z.nativeEnum(OrderStatus).optional(),
  reason: z.string().max(500, { message: 'Reason must not exceed 500 characters' }).optional(),
}).refine(
  (data) => {
    // If requestedDelivery is provided, validate it's in the future
    if (data.requestedDelivery) {
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      return data.requestedDelivery >= now;
    }
    return true;
  },
  { message: 'Requested delivery date must be today or in the future', path: ['requestedDelivery'] }
);

// Cancel Order Schema (AC #6)
export const CancelOrderSchema = z.object({
  reason: z.string().min(1, { message: 'Cancellation reason is required' }).max(500, { message: 'Reason must not exceed 500 characters' }),
});

// Order Filter Schema (AC #7)
export const OrderFilterSchema = z.object({
  status: z.nativeEnum(OrderStatus).optional(),
  customer: z.string().max(200, { message: 'Customer search must not exceed 200 characters' }).optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).refine(
  (data) => {
    // Validate date range if both provided
    if (data.fromDate && data.toDate) {
      return data.fromDate <= data.toDate;
    }
    return true;
  },
  { message: 'From date must be before or equal to To date', path: ['fromDate'] }
);

// Type inference exports for TypeScript
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;
export type UpdateOrderInput = z.infer<typeof UpdateOrderSchema>;
export type CancelOrderInput = z.infer<typeof CancelOrderSchema>;
export type OrderFilterInput = z.infer<typeof OrderFilterSchema>;

// ============================================================================
// Story 5.2: Allocation Schemas
// ============================================================================

// Allocation Strategy Schema
export const AllocationStrategySchema = z.enum(['fifo', 'priority']);

// Allocation Request Schema (AC #1, #2)
export const AllocationRequestSchema = z.object({
  strapUids: z.array(z.string().min(1)).min(1, { message: 'At least one strap UID is required' }),
  orderItemIndex: z.coerce.number().int().min(0, { message: 'Order item index must be non-negative' }),
});

// De-allocation Request Schema (AC #5, #6)
export const DeallocationRequestSchema = z.object({
  strapUids: z.array(z.string().min(1)).min(1, { message: 'At least one strap UID is required' }),
  reason: z.string().min(1, { message: 'De-allocation reason is required' }).max(500, { message: 'Reason must not exceed 500 characters' }),
});

// Auto-allocation Request Schema (AC #2)
export const AutoAllocationRequestSchema = z.object({
  strategy: AllocationStrategySchema,
  orderItemIndex: z.coerce.number().int().min(0).optional(),
});

// Available Straps Query Schema (AC #1)
export const AvailableStrapsQuerySchema = z.object({
  orderItemIndex: z.coerce.number().int().min(0, { message: 'Order item index must be non-negative' }),
  sortBy: z.enum(['completedAt', 'priority']).default('completedAt'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
  limit: z.coerce.number().int().min(1).max(500).default(100),
  offset: z.coerce.number().int().min(0).default(0),
});

// Allocation type inference exports
export type AllocationRequestInput = z.infer<typeof AllocationRequestSchema>;
export type DeallocationRequestInput = z.infer<typeof DeallocationRequestSchema>;
export type AutoAllocationRequestInput = z.infer<typeof AutoAllocationRequestSchema>;
export type AvailableStrapsQueryInput = z.infer<typeof AvailableStrapsQuerySchema>;
