-- Story 5.2: Add workflow_version_default to orders table
-- This field allows order-wide workflow version constraints for allocation

ALTER TABLE "orders" ADD COLUMN "workflow_version_default" TEXT;
