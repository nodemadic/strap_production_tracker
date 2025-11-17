-- Story 3.5: Workflow Library Management
-- Add library management fields to workflows table

-- Create WorkflowStatus enum
CREATE TYPE "WorkflowStatus" AS ENUM ('Draft', 'Published', 'Archived');

-- Add new columns to workflows table
ALTER TABLE "workflows"
  ADD COLUMN "status" "WorkflowStatus" NOT NULL DEFAULT 'Draft',
  ADD COLUMN "documentation" TEXT,
  ADD COLUMN "tags" JSONB NOT NULL DEFAULT '[]';

-- Create index on status field for efficient filtering
CREATE INDEX "idx_workflows_status" ON "workflows"("status");

-- Create GIN index on tags JSONB for tag-based queries
CREATE INDEX "idx_workflows_tags" ON "workflows" USING GIN("tags");
