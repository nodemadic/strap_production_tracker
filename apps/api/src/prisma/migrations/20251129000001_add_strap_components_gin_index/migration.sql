-- Story 5.3: Advanced Component Search - AC #6
-- Performance optimization: Add GIN index for JSONB component search
-- Target: <1 second search performance for 10,000 records

-- Create GIN index on the components JSONB column for efficient containment queries
-- This index supports the @> (containment) operator used in strap search
CREATE INDEX IF NOT EXISTS "idx_strap_components_gin" ON "straps" USING GIN ("components" jsonb_path_ops);

-- Create index on status for combined component + status filtering
CREATE INDEX IF NOT EXISTS "idx_strap_status" ON "straps" ("status");

-- Create composite index for common query patterns (workflow + status)
CREATE INDEX IF NOT EXISTS "idx_strap_workflow_status" ON "straps" ("workflow_id", "status");
