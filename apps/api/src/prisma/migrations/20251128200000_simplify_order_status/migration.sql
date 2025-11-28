-- Add new PartiallyAllocated status to OrderStatus enum
-- Note: We cannot update existing data in the same transaction as adding the enum value
-- due to PostgreSQL constraints. For fresh databases, this is not needed anyway.
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'PartiallyAllocated';
