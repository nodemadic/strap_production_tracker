-- Story 3.1: Workflow Data Model and Engine
-- Update Strap model to support workflow execution engine

-- Step 1: Add new columns to straps table (if not exist)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'straps' AND column_name = 'workflow_version') THEN
    ALTER TABLE "straps" ADD COLUMN "workflow_version" INTEGER;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'straps' AND column_name = 'production_notes') THEN
    ALTER TABLE "straps" ADD COLUMN "production_notes" TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'straps' AND column_name = 'assigned_to') THEN
    ALTER TABLE "straps" ADD COLUMN "assigned_to" TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'straps' AND column_name = 'scrapped_at') THEN
    ALTER TABLE "straps" ADD COLUMN "scrapped_at" TIMESTAMPTZ;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'straps' AND column_name = 'scrap_reason') THEN
    ALTER TABLE "straps" ADD COLUMN "scrap_reason" TEXT;
  END IF;
END $$;

-- Step 2: Rename current_step to current_step_index (if not already renamed)
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'straps' AND column_name = 'current_step') THEN
    ALTER TABLE "straps" RENAME COLUMN "current_step" TO "current_step_index";
  END IF;
END $$;

-- Step 3: Drop materialized view that depends on StrapStatus enum
DROP MATERIALIZED VIEW IF EXISTS active_production;

-- Step 4: Update StrapStatus enum with migration approach
-- Drop default temporarily
ALTER TABLE "straps" ALTER COLUMN "status" DROP DEFAULT;

-- Create new enum type with BOTH old and new values for migration
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'StrapStatus_new') THEN
    CREATE TYPE "StrapStatus_new" AS ENUM (
      'NotStarted', 'Queued',
      'InProgress',
      'Blocked',
      'ReadyForQA', 'QAInProgress', 'Testing',
      'Completed', 'Complete',
      'Shipped', 'Cancelled', 'Scrapped'
    );
  END IF;
END $$;

-- Alter column to use new enum type
ALTER TABLE "straps" ALTER COLUMN "status" TYPE "StrapStatus_new" USING ("status"::text::"StrapStatus_new");

-- Drop old enum and rename new enum
DROP TYPE "StrapStatus";
ALTER TYPE "StrapStatus_new" RENAME TO "StrapStatus";

-- Step 5: Update existing data to new enum values
-- NotStarted -> Queued
UPDATE "straps" SET "status" = 'Queued' WHERE "status" = 'NotStarted';
-- ReadyForQA -> Testing
UPDATE "straps" SET "status" = 'Testing' WHERE "status" = 'ReadyForQA';
-- QAInProgress -> Testing
UPDATE "straps" SET "status" = 'Testing' WHERE "status" = 'QAInProgress';
-- Completed -> Complete
UPDATE "straps" SET "status" = 'Complete' WHERE "status" = 'Completed';
-- Shipped -> Complete (best approximation)
UPDATE "straps" SET "status" = 'Complete' WHERE "status" = 'Shipped';
-- Cancelled -> Scrapped (best approximation)
UPDATE "straps" SET "status" = 'Scrapped' WHERE "status" = 'Cancelled';

-- Step 6: Now remove the old enum values we don't need anymore
-- Create final enum with only new values
CREATE TYPE "StrapStatus_final" AS ENUM ('Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped');

-- Alter column to use final enum type (all data should now be in new values)
ALTER TABLE "straps" ALTER COLUMN "status" TYPE "StrapStatus_final" USING ("status"::text::"StrapStatus_final");

-- Drop intermediate enum and rename final enum
DROP TYPE "StrapStatus";
ALTER TYPE "StrapStatus_final" RENAME TO "StrapStatus";

-- Set default for status to new value
ALTER TABLE "straps" ALTER COLUMN "status" SET DEFAULT 'Queued'::"StrapStatus";

-- Step 7: Backfill workflow_version for existing straps (use 1 as default)
UPDATE "straps" SET "workflow_version" = 1 WHERE "workflow_version" IS NULL;

-- Step 8: Make workflow_version NOT NULL now that data is backfilled
ALTER TABLE "straps" ALTER COLUMN "workflow_version" SET NOT NULL;

-- Step 9: Update workflow indexes with names
DROP INDEX IF EXISTS "workflows_product_line_is_active_idx";
DROP INDEX IF EXISTS "workflows_product_line_is_default_idx";
CREATE INDEX IF NOT EXISTS "idx_workflows_active" ON "workflows"("product_line", "is_active");
CREATE INDEX IF NOT EXISTS "idx_workflows_default" ON "workflows"("product_line", "is_default");

-- Step 10: Update strap indexes with names
DROP INDEX IF EXISTS "straps_status_idx";
DROP INDEX IF EXISTS "straps_workflow_id_idx";
DROP INDEX IF EXISTS "straps_priority_started_at_idx";
CREATE INDEX IF NOT EXISTS "idx_straps_status" ON "straps"("status");
CREATE INDEX IF NOT EXISTS "idx_straps_workflow" ON "straps"("workflow_id");
CREATE INDEX IF NOT EXISTS "idx_straps_priority" ON "straps"("priority", "started_at");

-- Step 11: Add foreign key for assigned_to (User relation) if not exists
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'straps_assigned_to_fkey') THEN
    ALTER TABLE "straps" ADD CONSTRAINT "straps_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
