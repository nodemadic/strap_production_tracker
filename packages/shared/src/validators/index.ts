/**
 * Runtime validators for string union types
 * Story 6.0.6: Local Development Workflow - SQLite compatibility
 */

import type {
  UserRole,
  ComponentCategory,
  PCBStatus,
  TestStatus,
  StrapStatus,
  StrapPriority,
  OrderStatus,
  WorkflowStatus,
  AdjustmentType,
  TrackingMode,
} from '../types';

// Value arrays for runtime validation
export const UserRoleValues = ['Engineer', 'OrderManagement', 'Technician', 'Admin'] as const;
export const ComponentCategoryValues = ['Enclosure', 'PCB', 'Fiber', 'Material', 'Other'] as const;
export const PCBStatusValues = ['Unflashed', 'Flashed', 'Available', 'Assigned', 'InUse', 'Failed', 'Salvaged', 'Quarantined'] as const;
export const TestStatusValues = ['Pending', 'Pass', 'Fail'] as const;
export const StrapStatusValues = ['Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped'] as const;
export const StrapPriorityValues = ['Low', 'Normal', 'High', 'Urgent'] as const;
export const OrderStatusValues = ['Draft', 'Confirmed', 'Allocated', 'InProduction', 'Fulfilled', 'ReadyToShip', 'Shipped', 'Delivered', 'Cancelled'] as const;
export const WorkflowStatusValues = ['Draft', 'Published', 'Archived'] as const;
export const AdjustmentTypeValues = ['Increment', 'Decrement', 'Recount', 'Consumption'] as const;
export const TrackingModeValues = ['TOTAL', 'PER_SIZE'] as const;

// Validator functions
export const isValidUserRole = (value: string): value is UserRole =>
  UserRoleValues.includes(value as UserRole);

export const isValidComponentCategory = (value: string): value is ComponentCategory =>
  ComponentCategoryValues.includes(value as ComponentCategory);

export const isValidPCBStatus = (value: string): value is PCBStatus =>
  PCBStatusValues.includes(value as PCBStatus);

export const isValidTestStatus = (value: string): value is TestStatus =>
  TestStatusValues.includes(value as TestStatus);

export const isValidStrapStatus = (value: string): value is StrapStatus =>
  StrapStatusValues.includes(value as StrapStatus);

export const isValidStrapPriority = (value: string): value is StrapPriority =>
  StrapPriorityValues.includes(value as StrapPriority);

export const isValidOrderStatus = (value: string): value is OrderStatus =>
  OrderStatusValues.includes(value as OrderStatus);

export const isValidWorkflowStatus = (value: string): value is WorkflowStatus =>
  WorkflowStatusValues.includes(value as WorkflowStatus);

export const isValidAdjustmentType = (value: string): value is AdjustmentType =>
  AdjustmentTypeValues.includes(value as AdjustmentType);

export const isValidTrackingMode = (value: string): value is TrackingMode =>
  TrackingModeValues.includes(value as TrackingMode);
