-- Add Shipped status to StrapStatus enum
ALTER TYPE "StrapStatus" ADD VALUE IF NOT EXISTS 'Shipped';
