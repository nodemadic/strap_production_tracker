# Database Schema

```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- User roles enum
CREATE TYPE user_role AS ENUM ('Engineer', 'OrderManagement', 'Technician', 'Admin');

-- Component category types
CREATE TYPE component_category AS ENUM ('Enclosure', 'PCB', 'Fiber', 'Material', 'Other');

-- PCB status enum
CREATE TYPE pcb_status AS ENUM ('Unflashed', 'Flashed', 'Available', 'Assigned', 'InUse', 'Failed', 'Salvaged', 'Quarantined');

-- PCB test status
CREATE TYPE test_status AS ENUM ('Pending', 'Pass', 'Fail');

-- Strap status
CREATE TYPE strap_status AS ENUM ('Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped');

-- Strap priority
CREATE TYPE strap_priority AS ENUM ('Low', 'Normal', 'High', 'Urgent');

-- Order status
CREATE TYPE order_status AS ENUM ('Draft', 'Confirmed', 'InProduction', 'ReadyToShip', 'Shipped', 'Delivered', 'Cancelled');

-- Workflow status
CREATE TYPE workflow_status AS ENUM ('Draft', 'Published', 'Archived');

-- Adjustment types
CREATE TYPE adjustment_type AS ENUM ('Increment', 'Decrement', 'Recount', 'Consumption');

-- Tracking mode for standing inventory
CREATE TYPE tracking_mode AS ENUM ('TOTAL', 'PER_SIZE');

-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL DEFAULT 'Technician',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role) WHERE is_active = true;

-- Components table
CREATE TABLE components (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sku VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    category component_category NOT NULL,
    sub_category VARCHAR(100),
    unit_of_measure VARCHAR(50) NOT NULL DEFAULT 'ea',
    current_stock DECIMAL(10,2) NOT NULL DEFAULT 0,
    reorder_threshold DECIMAL(10,2) NOT NULL DEFAULT 0,
    compatibility_rules JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_components_sku ON components(sku);
CREATE INDEX idx_components_category ON components(category) WHERE is_active = true;
CREATE INDEX idx_components_low_stock ON components(current_stock, reorder_threshold)
    WHERE is_active = true AND current_stock <= reorder_threshold;

-- PCBs table (special component type with lifecycle)
CREATE TABLE pcbs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    serial_number CHAR(6) UNIQUE NOT NULL CHECK (serial_number ~ '^[0-9]{6}$'),
    component_id UUID NOT NULL REFERENCES components(id),
    status pcb_status NOT NULL DEFAULT 'Unflashed',
    firmware_version VARCHAR(50),
    test_status test_status,
    test_results JSONB DEFAULT '{}',
    current_strap_id UUID,
    quarantine_reason TEXT,
    history JSONB DEFAULT '[]',
    flashed_at TIMESTAMPTZ,
    flashed_by UUID REFERENCES users(id),
    tested_at TIMESTAMPTZ,
    tested_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_pcbs_serial ON pcbs(serial_number);
CREATE INDEX idx_pcbs_status ON pcbs(status);
CREATE INDEX idx_pcbs_available ON pcbs(status)
    WHERE status IN ('Available', 'Salvaged');
CREATE INDEX idx_pcbs_strap ON pcbs(current_strap_id)
    WHERE current_strap_id IS NOT NULL;

-- Workflows table
CREATE TABLE workflows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    product_line VARCHAR(100) NOT NULL,
    description TEXT,
    steps JSONB NOT NULL,
    status workflow_status NOT NULL DEFAULT 'Draft',
    size_configuration JSONB, -- Configuration for size options
    is_active BOOLEAN DEFAULT true,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(name, version)
);

CREATE INDEX idx_workflows_active ON workflows(product_line) WHERE is_active = true;
CREATE INDEX idx_workflows_default ON workflows(product_line) WHERE is_default = true;

-- Straps table
CREATE TABLE straps (
    uid VARCHAR(50) PRIMARY KEY,
    workflow_id UUID NOT NULL REFERENCES workflows(id),
    workflow_version INTEGER NOT NULL,
    workflow_snapshot JSONB NOT NULL,
    current_step_index INTEGER NOT NULL DEFAULT 0,
    status strap_status NOT NULL DEFAULT 'Queued',
    priority strap_priority NOT NULL DEFAULT 'Normal',
    size VARCHAR(10), -- Size field for S, M, L, XL, etc.
    components JSONB NOT NULL DEFAULT '[]',
    pcb_id UUID REFERENCES pcbs(id),
    order_id UUID,
    production_notes TEXT,
    step_history JSONB DEFAULT '[]',
    scrap_reason TEXT,
    started_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    scrapped_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id),
    assigned_to UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_straps_status ON straps(status);
CREATE INDEX idx_straps_workflow ON straps(workflow_id);
CREATE INDEX idx_straps_order ON straps(order_id) WHERE order_id IS NOT NULL;
CREATE INDEX idx_straps_pcb ON straps(pcb_id) WHERE pcb_id IS NOT NULL;
CREATE INDEX idx_straps_priority ON straps(priority, started_at)
    WHERE status IN ('Queued', 'InProgress');

-- Orders table
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_number VARCHAR(50) UNIQUE NOT NULL,
    customer JSONB NOT NULL,
    items JSONB NOT NULL,
    status order_status NOT NULL DEFAULT 'Draft',
    requested_delivery DATE NOT NULL,
    estimated_delivery DATE,
    allocated_straps TEXT[],
    shipping_info JSONB,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_orders_number ON orders(order_number);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_delivery ON orders(requested_delivery);

-- Inventory adjustments table (audit trail)
CREATE TABLE inventory_adjustments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    component_id UUID NOT NULL REFERENCES components(id),
    adjustment_type adjustment_type NOT NULL,
    previous_quantity DECIMAL(10,2) NOT NULL,
    new_quantity DECIMAL(10,2) NOT NULL,
    quantity_change DECIMAL(10,2) NOT NULL,
    reason TEXT NOT NULL,
    related_strap_id VARCHAR(50) REFERENCES straps(uid),
    performed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    performed_by UUID REFERENCES users(id)
);

CREATE INDEX idx_adjustments_component ON inventory_adjustments(component_id);
CREATE INDEX idx_adjustments_date ON inventory_adjustments(performed_at);
CREATE INDEX idx_adjustments_strap ON inventory_adjustments(related_strap_id)
    WHERE related_strap_id IS NOT NULL;

-- Component compatibility matrix (normalized for queries)
CREATE TABLE component_compatibility (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    component_a_id UUID NOT NULL REFERENCES components(id),
    component_b_id UUID NOT NULL REFERENCES components(id),
    is_compatible BOOLEAN NOT NULL DEFAULT false,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    UNIQUE(component_a_id, component_b_id)
);

CREATE INDEX idx_compatibility_lookup ON component_compatibility(component_a_id, component_b_id);

-- Audit log table (for critical operations)
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    action VARCHAR(50) NOT NULL,
    changes JSONB,
    user_id UUID REFERENCES users(id),
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_user ON audit_logs(user_id);
CREATE INDEX idx_audit_date ON audit_logs(created_at);

-- Helper functions and triggers
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers to all tables
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_components_updated_at BEFORE UPDATE ON components
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_pcbs_updated_at BEFORE UPDATE ON pcbs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_workflows_updated_at BEFORE UPDATE ON workflows
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_straps_updated_at BEFORE UPDATE ON straps
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Function to get next PCB serial number
CREATE OR REPLACE FUNCTION get_next_pcb_serial()
RETURNS CHAR(6) AS $$
DECLARE
    max_serial CHAR(6);
    next_number INTEGER;
BEGIN
    SELECT serial_number INTO max_serial
    FROM pcbs
    ORDER BY serial_number DESC
    LIMIT 1;

    IF max_serial IS NULL THEN
        RETURN '000001';
    END IF;

    next_number := CAST(max_serial AS INTEGER) + 1;
    RETURN LPAD(next_number::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

-- Views for common queries
CREATE VIEW low_stock_components AS
SELECT
    c.*,
    (c.current_stock - c.reorder_threshold) as stock_variance
FROM components c
WHERE c.is_active = true
    AND c.current_stock <= c.reorder_threshold
ORDER BY stock_variance ASC;

CREATE VIEW available_pcbs AS
SELECT
    p.*,
    c.name as component_name,
    c.sku as component_sku
FROM pcbs p
JOIN components c ON p.component_id = c.id
WHERE p.status IN ('Available', 'Salvaged')
    AND p.test_status = 'Pass'
ORDER BY p.serial_number;

CREATE VIEW active_production AS
SELECT
    s.*,
    w.name as workflow_name,
    w.product_line,
    u.name as assigned_to_name,
    o.order_number
FROM straps s
JOIN workflows w ON s.workflow_id = w.id
LEFT JOIN users u ON s.assigned_to = u.id
LEFT JOIN orders o ON s.order_id = o.id
WHERE s.status IN ('Queued', 'InProgress', 'Blocked', 'Testing')
ORDER BY s.priority DESC, s.started_at ASC;

-- Standing Inventory table for tracking target vs actual inventory levels
CREATE TABLE standing_inventory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_line VARCHAR(255) NOT NULL,
    target_count INTEGER NOT NULL,
    current_count INTEGER DEFAULT 0,
    tracking_mode tracking_mode NOT NULL, -- TOTAL or PER_SIZE
    size VARCHAR(10), -- S, M, L, XL - required if tracking_mode=PER_SIZE
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(product_line, size),
    CHECK ((tracking_mode = 'PER_SIZE' AND size IS NOT NULL) OR
           (tracking_mode = 'TOTAL' AND size IS NULL))
);

CREATE INDEX idx_standing_inventory_product ON standing_inventory(product_line, is_active);

-- Standing Inventory Adjustments for audit trail
CREATE TABLE standing_inventory_adjustments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    inventory_id UUID NOT NULL REFERENCES standing_inventory(id) ON DELETE CASCADE,
    previous_count INTEGER NOT NULL,
    new_count INTEGER NOT NULL,
    adjusted_by UUID NOT NULL REFERENCES users(id),
    adjusted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    reason TEXT,

    FOREIGN KEY (inventory_id) REFERENCES standing_inventory(id) ON DELETE CASCADE,
    FOREIGN KEY (adjusted_by) REFERENCES users(id)
);

CREATE INDEX idx_standing_inventory_adjustments_inventory ON standing_inventory_adjustments(inventory_id);
CREATE INDEX idx_standing_inventory_adjustments_date ON standing_inventory_adjustments(adjusted_at);
```
