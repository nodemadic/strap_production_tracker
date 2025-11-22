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
