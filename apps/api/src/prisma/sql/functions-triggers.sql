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
