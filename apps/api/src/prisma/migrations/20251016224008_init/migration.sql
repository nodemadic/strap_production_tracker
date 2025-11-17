/*
  Warnings:

  - Added the required column `password_hash` to the `users` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('Engineer', 'OrderManagement', 'Technician', 'Admin');

-- CreateEnum
CREATE TYPE "ComponentCategory" AS ENUM ('Enclosure', 'PCB', 'Fiber', 'Material', 'Other');

-- CreateEnum
CREATE TYPE "PCBStatus" AS ENUM ('Unflashed', 'Flashed', 'Available', 'Assigned', 'InUse', 'Failed', 'Salvaged', 'Quarantined');

-- CreateEnum
CREATE TYPE "TestStatus" AS ENUM ('Pending', 'Pass', 'Fail');

-- CreateEnum
CREATE TYPE "StrapStatus" AS ENUM ('NotStarted', 'InProgress', 'Blocked', 'ReadyForQA', 'QAInProgress', 'Completed', 'Shipped', 'Cancelled');

-- CreateEnum
CREATE TYPE "StrapPriority" AS ENUM ('Low', 'Normal', 'High', 'Urgent');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('Draft', 'Confirmed', 'InProduction', 'ReadyToShip', 'Shipped', 'Delivered', 'Cancelled');

-- CreateEnum
CREATE TYPE "AdjustmentType" AS ENUM ('StockIn', 'StockOut', 'StrapConsumption', 'StrapReturn', 'Correction', 'Damaged', 'Lost');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "last_login_at" TIMESTAMP(3),
ADD COLUMN     "password_hash" TEXT NOT NULL,
ADD COLUMN     "role" "UserRole" NOT NULL DEFAULT 'Technician';

-- CreateTable
CREATE TABLE "components" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "ComponentCategory" NOT NULL,
    "description" TEXT,
    "current_stock" INTEGER NOT NULL DEFAULT 0,
    "reorder_threshold" INTEGER NOT NULL DEFAULT 10,
    "unit_cost" DECIMAL(10,2),
    "compatibility_rules" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pcbs" (
    "id" TEXT NOT NULL,
    "serial_number" CHAR(6) NOT NULL,
    "component_id" TEXT NOT NULL,
    "status" "PCBStatus" NOT NULL DEFAULT 'Unflashed',
    "test_status" "TestStatus" NOT NULL DEFAULT 'Pending',
    "current_strap_id" TEXT,
    "history" JSONB NOT NULL DEFAULT '[]',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "pcbs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflows" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "product_line" TEXT NOT NULL,
    "steps" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "workflows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "straps" (
    "uid" VARCHAR(50) NOT NULL,
    "workflow_id" TEXT NOT NULL,
    "order_id" TEXT,
    "pcb_id" TEXT,
    "workflow_snapshot" JSONB NOT NULL,
    "components" JSONB NOT NULL DEFAULT '[]',
    "step_history" JSONB NOT NULL DEFAULT '[]',
    "status" "StrapStatus" NOT NULL DEFAULT 'NotStarted',
    "priority" "StrapPriority" NOT NULL DEFAULT 'Normal',
    "current_step" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "completed_by" TEXT,

    CONSTRAINT "straps_pkey" PRIMARY KEY ("uid")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "order_number" TEXT NOT NULL,
    "customer" JSONB NOT NULL,
    "items" JSONB NOT NULL,
    "allocated_straps" TEXT[],
    "status" "OrderStatus" NOT NULL DEFAULT 'Draft',
    "requested_delivery" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_adjustments" (
    "id" TEXT NOT NULL,
    "component_id" TEXT NOT NULL,
    "adjustment_type" "AdjustmentType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "related_strap_id" TEXT,
    "performed_by" TEXT NOT NULL,
    "performed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notes" TEXT,

    CONSTRAINT "inventory_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "component_compatibility" (
    "id" TEXT NOT NULL,
    "component_a_id" TEXT NOT NULL,
    "component_b_id" TEXT NOT NULL,
    "is_compatible" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "component_compatibility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "components_sku_key" ON "components"("sku");

-- CreateIndex
CREATE INDEX "components_sku_idx" ON "components"("sku");

-- CreateIndex
CREATE INDEX "components_category_is_active_idx" ON "components"("category", "is_active");

-- CreateIndex
CREATE INDEX "components_current_stock_reorder_threshold_idx" ON "components"("current_stock", "reorder_threshold");

-- CreateIndex
CREATE UNIQUE INDEX "pcbs_serial_number_key" ON "pcbs"("serial_number");

-- CreateIndex
CREATE UNIQUE INDEX "pcbs_current_strap_id_key" ON "pcbs"("current_strap_id");

-- CreateIndex
CREATE INDEX "pcbs_serial_number_idx" ON "pcbs"("serial_number");

-- CreateIndex
CREATE INDEX "pcbs_status_idx" ON "pcbs"("status");

-- CreateIndex
CREATE INDEX "pcbs_test_status_idx" ON "pcbs"("test_status");

-- CreateIndex
CREATE INDEX "workflows_product_line_is_active_idx" ON "workflows"("product_line", "is_active");

-- CreateIndex
CREATE INDEX "workflows_product_line_is_default_idx" ON "workflows"("product_line", "is_default");

-- CreateIndex
CREATE UNIQUE INDEX "workflows_name_version_key" ON "workflows"("name", "version");

-- CreateIndex
CREATE INDEX "straps_status_idx" ON "straps"("status");

-- CreateIndex
CREATE INDEX "straps_workflow_id_idx" ON "straps"("workflow_id");

-- CreateIndex
CREATE INDEX "straps_order_id_idx" ON "straps"("order_id");

-- CreateIndex
CREATE INDEX "straps_pcb_id_idx" ON "straps"("pcb_id");

-- CreateIndex
CREATE INDEX "straps_priority_started_at_idx" ON "straps"("priority", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "orders_order_number_key" ON "orders"("order_number");

-- CreateIndex
CREATE INDEX "orders_order_number_idx" ON "orders"("order_number");

-- CreateIndex
CREATE INDEX "orders_status_idx" ON "orders"("status");

-- CreateIndex
CREATE INDEX "orders_requested_delivery_idx" ON "orders"("requested_delivery");

-- CreateIndex
CREATE INDEX "inventory_adjustments_component_id_idx" ON "inventory_adjustments"("component_id");

-- CreateIndex
CREATE INDEX "inventory_adjustments_performed_at_idx" ON "inventory_adjustments"("performed_at");

-- CreateIndex
CREATE INDEX "inventory_adjustments_related_strap_id_idx" ON "inventory_adjustments"("related_strap_id");

-- CreateIndex
CREATE UNIQUE INDEX "component_compatibility_component_a_id_component_b_id_key" ON "component_compatibility"("component_a_id", "component_b_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_is_active_idx" ON "users"("role", "is_active");

-- AddForeignKey
ALTER TABLE "components" ADD CONSTRAINT "components_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "components" ADD CONSTRAINT "components_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pcbs" ADD CONSTRAINT "pcbs_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pcbs" ADD CONSTRAINT "pcbs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pcbs" ADD CONSTRAINT "pcbs_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pcbs" ADD CONSTRAINT "pcbs_current_strap_id_fkey" FOREIGN KEY ("current_strap_id") REFERENCES "straps"("uid") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflows" ADD CONSTRAINT "workflows_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflows" ADD CONSTRAINT "workflows_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "straps" ADD CONSTRAINT "straps_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "workflows"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "straps" ADD CONSTRAINT "straps_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "straps" ADD CONSTRAINT "straps_pcb_id_fkey" FOREIGN KEY ("pcb_id") REFERENCES "pcbs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "straps" ADD CONSTRAINT "straps_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "straps" ADD CONSTRAINT "straps_completed_by_fkey" FOREIGN KEY ("completed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_adjustments" ADD CONSTRAINT "inventory_adjustments_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_adjustments" ADD CONSTRAINT "inventory_adjustments_related_strap_id_fkey" FOREIGN KEY ("related_strap_id") REFERENCES "straps"("uid") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_adjustments" ADD CONSTRAINT "inventory_adjustments_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "component_compatibility" ADD CONSTRAINT "component_compatibility_component_a_id_fkey" FOREIGN KEY ("component_a_id") REFERENCES "components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "component_compatibility" ADD CONSTRAINT "component_compatibility_component_b_id_fkey" FOREIGN KEY ("component_b_id") REFERENCES "components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- Database Functions and Triggers for Strap Production Tracker
-- Story 1.2: Helper functions and automated triggers

-- ============================================================================
-- TRIGGER FUNCTION: update_updated_at
-- Purpose: Automatically update updated_at timestamp on record modification
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply update_updated_at trigger to all tables with updated_at field
DROP TRIGGER IF EXISTS users_updated_at_trigger ON users;
CREATE TRIGGER users_updated_at_trigger
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS components_updated_at_trigger ON components;
CREATE TRIGGER components_updated_at_trigger
    BEFORE UPDATE ON components
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS pcbs_updated_at_trigger ON pcbs;
CREATE TRIGGER pcbs_updated_at_trigger
    BEFORE UPDATE ON pcbs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS workflows_updated_at_trigger ON workflows;
CREATE TRIGGER workflows_updated_at_trigger
    BEFORE UPDATE ON workflows
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS straps_updated_at_trigger ON straps;
CREATE TRIGGER straps_updated_at_trigger
    BEFORE UPDATE ON straps
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS orders_updated_at_trigger ON orders;
CREATE TRIGGER orders_updated_at_trigger
    BEFORE UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- FUNCTION: get_next_pcb_serial
-- Purpose: Generate next sequential 6-digit PCB serial number
-- Returns: CHAR(6) formatted as '000001', '000002', etc.
-- ============================================================================
CREATE OR REPLACE FUNCTION get_next_pcb_serial()
RETURNS CHAR(6) AS $$
DECLARE
    current_max VARCHAR(6);
    next_num INTEGER;
    next_serial CHAR(6);
BEGIN
    -- Get the current maximum serial number
    SELECT serial_number INTO current_max
    FROM pcbs
    ORDER BY serial_number DESC
    LIMIT 1;

    -- If no serials exist, start at 1
    IF current_max IS NULL THEN
        next_num := 1;
    ELSE
        -- Convert to integer and increment
        next_num := CAST(current_max AS INTEGER) + 1;
    END IF;

    -- Format as 6-digit zero-padded string
    next_serial := LPAD(next_num::TEXT, 6, '0');

    -- Validate format (should always pass, but safety check)
    IF next_serial !~ '^[0-9]{6}$' THEN
        RAISE EXCEPTION 'Generated serial number % does not match required format', next_serial;
    END IF;

    RETURN next_serial;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- FUNCTION: validate_pcb_serial
-- Purpose: Validation function for PCB serial number format
-- Returns: Boolean indicating if serial matches required format
-- ============================================================================
CREATE OR REPLACE FUNCTION validate_pcb_serial(serial VARCHAR)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN serial ~ '^[0-9]{6}$';
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Add CHECK constraint to PCBs table for serial number validation
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'pcb_serial_number_format_check'
    ) THEN
        ALTER TABLE pcbs
        ADD CONSTRAINT pcb_serial_number_format_check
        CHECK (serial_number ~ '^[0-9]{6}$');
    END IF;
END $$;

-- ============================================================================
-- FUNCTION: log_inventory_adjustment
-- Purpose: Helper function to log inventory changes
-- ============================================================================
CREATE OR REPLACE FUNCTION log_inventory_adjustment(
    p_component_id UUID,
    p_adjustment_type TEXT,
    p_quantity INTEGER,
    p_performed_by UUID,
    p_related_strap_id VARCHAR(50) DEFAULT NULL,
    p_notes TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    adjustment_id UUID;
BEGIN
    INSERT INTO inventory_adjustments (
        id,
        component_id,
        adjustment_type,
        quantity,
        related_strap_id,
        performed_by,
        performed_at,
        notes
    ) VALUES (
        gen_random_uuid(),
        p_component_id,
        p_adjustment_type::adjustment_type,
        p_quantity,
        p_related_strap_id,
        p_performed_by,
        CURRENT_TIMESTAMP,
        p_notes
    )
    RETURNING id INTO adjustment_id;

    -- Update component stock
    UPDATE components
    SET current_stock = current_stock + p_quantity
    WHERE id = p_component_id;

    RETURN adjustment_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- FUNCTION: get_workflow_current_version
-- Purpose: Get the current active default version of a workflow by product line
-- ============================================================================
CREATE OR REPLACE FUNCTION get_workflow_current_version(p_product_line TEXT)
RETURNS UUID AS $$
DECLARE
    workflow_id UUID;
BEGIN
    SELECT id INTO workflow_id
    FROM workflows
    WHERE product_line = p_product_line
      AND is_active = true
      AND is_default = true
    ORDER BY version DESC
    LIMIT 1;

    IF workflow_id IS NULL THEN
        RAISE EXCEPTION 'No active default workflow found for product line: %', p_product_line;
    END IF;

    RETURN workflow_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- FUNCTION: check_component_stock
-- Purpose: Check if sufficient stock exists for component allocation
-- ============================================================================
CREATE OR REPLACE FUNCTION check_component_stock(
    p_component_id UUID,
    p_required_quantity INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
    available_stock INTEGER;
BEGIN
    SELECT current_stock INTO available_stock
    FROM components
    WHERE id = p_component_id AND is_active = true;

    IF available_stock IS NULL THEN
        RETURN false;
    END IF;

    RETURN available_stock >= p_required_quantity;
END;
$$ LANGUAGE plpgsql;
-- Database Views for Strap Production Tracker
-- Story 1.2: Materialized views for common queries

-- ============================================================================
-- MATERIALIZED VIEW: low_stock_components
-- Purpose: Quick lookup for components below reorder threshold
-- ============================================================================
CREATE MATERIALIZED VIEW IF NOT EXISTS low_stock_components AS
SELECT
    c.id,
    c.sku,
    c.name,
    c.category,
    c.current_stock,
    c.reorder_threshold,
    (c.reorder_threshold - c.current_stock) AS units_needed
FROM
    components c
WHERE
    c.current_stock <= c.reorder_threshold
    AND c.is_active = true
ORDER BY
    (c.reorder_threshold - c.current_stock) DESC;

-- Create index on materialized view
CREATE UNIQUE INDEX IF NOT EXISTS low_stock_components_id_idx ON low_stock_components(id);
CREATE INDEX IF NOT EXISTS low_stock_components_category_idx ON low_stock_components(category);

-- ============================================================================
-- MATERIALIZED VIEW: available_pcbs
-- Purpose: Quick lookup for PCBs ready for assignment
-- ============================================================================
CREATE MATERIALIZED VIEW IF NOT EXISTS available_pcbs AS
SELECT
    p.id,
    p.serial_number,
    p.component_id,
    p.status,
    p.test_status,
    p.created_at,
    c.name AS component_name,
    c.sku AS component_sku
FROM
    pcbs p
    INNER JOIN components c ON p.component_id = c.id
WHERE
    (p.status = 'Available' OR p.status = 'Salvaged')
    AND p.test_status = 'Pass'
    AND p.current_strap_id IS NULL
ORDER BY
    p.created_at ASC;

-- Create index on materialized view
CREATE UNIQUE INDEX IF NOT EXISTS available_pcbs_id_idx ON available_pcbs(id);
CREATE INDEX IF NOT EXISTS available_pcbs_serial_idx ON available_pcbs(serial_number);

-- ============================================================================
-- MATERIALIZED VIEW: active_production
-- Purpose: Kanban board query optimization
-- ============================================================================
CREATE MATERIALIZED VIEW IF NOT EXISTS active_production AS
SELECT
    s.uid,
    s.status,
    s.priority,
    s.current_step,
    s.started_at,
    s.created_at,
    s.workflow_id,
    w.name AS workflow_name,
    w.product_line,
    s.order_id,
    o.order_number,
    o.customer->>'name' AS customer_name,
    s.pcb_id,
    p.serial_number AS pcb_serial,
    s.created_by,
    u.name AS creator_name,
    u.role AS creator_role,
    EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - s.started_at)) / 3600 AS hours_in_production
FROM
    straps s
    INNER JOIN workflows w ON s.workflow_id = w.id
    LEFT JOIN orders o ON s.order_id = o.id
    LEFT JOIN pcbs p ON s.pcb_id = p.id
    LEFT JOIN users u ON s.created_by = u.id
WHERE
    s.status IN ('NotStarted', 'InProgress', 'Blocked', 'ReadyForQA', 'QAInProgress')
ORDER BY
    s.priority DESC,
    s.started_at ASC NULLS LAST;

-- Create index on materialized view
CREATE UNIQUE INDEX IF NOT EXISTS active_production_uid_idx ON active_production(uid);
CREATE INDEX IF NOT EXISTS active_production_status_idx ON active_production(status);
CREATE INDEX IF NOT EXISTS active_production_priority_idx ON active_production(priority);

-- ============================================================================
-- REFRESH FUNCTION
-- Purpose: Manual refresh of all materialized views
-- ============================================================================
CREATE OR REPLACE FUNCTION refresh_materialized_views()
RETURNS void AS $$
BEGIN
    REFRESH MATERIALIZED VIEW CONCURRENTLY low_stock_components;
    REFRESH MATERIALIZED VIEW CONCURRENTLY available_pcbs;
    REFRESH MATERIALIZED VIEW CONCURRENTLY active_production;
END;
$$ LANGUAGE plpgsql;

-- Grant execute permission (will be applied after user creation)
-- GRANT EXECUTE ON FUNCTION refresh_materialized_views() TO postgres;
