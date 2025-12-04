/**
 * Order Validation Schemas
 * Story 5.1: Order Entry and Management
 *
 * Shared between frontend form validation and backend request validation
 */

import { z } from 'zod';
import { OrderStatusValues } from '../validators';

// Customer Schema (AC #1)
export const CustomerSchema = z.object({
  name: z.string().min(1, { message: 'Customer name is required' }).max(200, { message: 'Name must not exceed 200 characters' }),
  email: z.string().email({ message: 'Valid email is required' }).max(255, { message: 'Email must not exceed 255 characters' }),
  company: z.string().max(200, { message: 'Company name must not exceed 200 characters' }).optional(),
});

// OrderItem Schema (AC #1)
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
  status: z.enum(OrderStatusValues).optional(),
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
  status: z.enum(OrderStatusValues).optional(),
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
