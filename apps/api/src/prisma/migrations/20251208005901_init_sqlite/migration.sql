-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'Technician',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "preferences" JSONB,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "last_login_at" DATETIME
);

-- CreateTable
CREATE TABLE "components" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "sub_category" TEXT,
    "description" TEXT,
    "unit_of_measure" TEXT NOT NULL DEFAULT 'ea',
    "current_stock" REAL NOT NULL DEFAULT 0,
    "allocated_quantity" REAL NOT NULL DEFAULT 0,
    "reorder_threshold" REAL NOT NULL DEFAULT 10,
    "unit_cost" REAL,
    "compatibility_rules" JSONB,
    "metadata" JSONB,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT
);

-- CreateTable
CREATE TABLE "pcbs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "serial_number" TEXT NOT NULL,
    "component_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Unflashed',
    "firmware_version" TEXT,
    "test_status" TEXT,
    "test_results" JSONB,
    "current_strap_id" TEXT,
    "quarantine_reason" TEXT,
    "history" JSONB NOT NULL DEFAULT [],
    "notes" TEXT,
    "flashed_at" DATETIME,
    "flashed_by" TEXT,
    "tested_at" DATETIME,
    "tested_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,
    CONSTRAINT "pcbs_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "components" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "pcbs_current_strap_id_fkey" FOREIGN KEY ("current_strap_id") REFERENCES "straps" ("uid") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "workflows" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "product_line" TEXT NOT NULL,
    "product_line_id" TEXT,
    "steps" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Draft',
    "documentation" TEXT,
    "tags" JSONB NOT NULL DEFAULT [],
    "size_configuration" JSONB,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT,
    CONSTRAINT "workflows_product_line_id_fkey" FOREIGN KEY ("product_line_id") REFERENCES "product_lines" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "workflow_validations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflow_id" TEXT NOT NULL,
    "workflow_version" INTEGER NOT NULL,
    "validation_type" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "errors" JSONB,
    "warnings" JSONB,
    "execution_log" JSONB,
    "performance_metrics" JSONB,
    "performed_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "performed_by" TEXT NOT NULL,
    CONSTRAINT "workflow_validations_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "workflows" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "straps" (
    "uid" TEXT NOT NULL PRIMARY KEY,
    "workflow_id" TEXT NOT NULL,
    "workflow_version" INTEGER NOT NULL,
    "order_id" TEXT,
    "pcb_id" TEXT,
    "workflow_snapshot" JSONB NOT NULL,
    "components" JSONB NOT NULL DEFAULT [],
    "step_history" JSONB NOT NULL DEFAULT [],
    "status" TEXT NOT NULL DEFAULT 'Queued',
    "priority" TEXT NOT NULL DEFAULT 'Normal',
    "current_step_index" INTEGER NOT NULL DEFAULT 0,
    "production_notes" TEXT,
    "assigned_to" TEXT,
    "size" TEXT,
    "started_at" DATETIME,
    "completed_at" DATETIME,
    "scrapped_at" DATETIME,
    "scrap_reason" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "created_by" TEXT,
    "completed_by" TEXT,
    CONSTRAINT "straps_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "workflows" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "straps_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "straps_pcb_id_fkey" FOREIGN KEY ("pcb_id") REFERENCES "pcbs" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "order_number" TEXT NOT NULL,
    "customer" JSONB NOT NULL,
    "items" JSONB NOT NULL,
    "allocated_straps" JSONB NOT NULL DEFAULT [],
    "status" TEXT NOT NULL DEFAULT 'Draft',
    "requested_delivery" DATETIME,
    "shipping_info" JSONB,
    "change_history" JSONB NOT NULL DEFAULT [],
    "notes" TEXT,
    "workflow_version_default" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "created_by" TEXT,
    "updated_by" TEXT
);

-- CreateTable
CREATE TABLE "inventory_adjustments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "component_id" TEXT NOT NULL,
    "adjustment_type" TEXT NOT NULL,
    "previous_quantity" REAL NOT NULL,
    "new_quantity" REAL NOT NULL,
    "quantity_change" REAL NOT NULL,
    "reason" TEXT NOT NULL,
    "related_strap_id" TEXT,
    "performed_by" TEXT NOT NULL,
    "performed_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "inventory_adjustments_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "components" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "inventory_adjustments_related_strap_id_fkey" FOREIGN KEY ("related_strap_id") REFERENCES "straps" ("uid") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "inventory_snapshots" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "snapshot_data" JSONB NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "component_compatibility" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "component_a_id" TEXT NOT NULL,
    "component_b_id" TEXT NOT NULL,
    "is_compatible" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "effective_date" DATETIME,
    "expiry_date" DATETIME,
    "created_by" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "component_compatibility_component_a_id_fkey" FOREIGN KEY ("component_a_id") REFERENCES "components" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "component_compatibility_component_b_id_fkey" FOREIGN KEY ("component_b_id") REFERENCES "components" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "changes" JSONB NOT NULL,
    "user_id" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "finished_straps" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "strap_uid" TEXT NOT NULL,
    "completed_at" DATETIME NOT NULL,
    "quality_verified_by" TEXT NOT NULL,
    "completion_metrics" JSONB NOT NULL,
    "component_snapshot" JSONB NOT NULL,
    "is_available_for_orders" BOOLEAN NOT NULL DEFAULT true,
    "quarantine_reason" TEXT,
    "quarantined_at" DATETIME,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_signed_out" BOOLEAN NOT NULL DEFAULT false,
    "signed_out_by" TEXT,
    "signed_out_at" DATETIME,
    "sign_out_reason" TEXT,
    "expected_return_date" DATETIME,
    CONSTRAINT "finished_straps_strap_uid_fkey" FOREIGN KEY ("strap_uid") REFERENCES "straps" ("uid") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "standing_inventory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "product_line" TEXT NOT NULL,
    "product_line_id" TEXT,
    "target_count" INTEGER NOT NULL,
    "current_count" INTEGER NOT NULL DEFAULT 0,
    "tracking_mode" TEXT NOT NULL,
    "size" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "standing_inventory_product_line_id_fkey" FOREIGN KEY ("product_line_id") REFERENCES "product_lines" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "standing_inventory_adjustments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "inventory_id" TEXT NOT NULL,
    "previous_count" INTEGER NOT NULL,
    "new_count" INTEGER NOT NULL,
    "adjusted_by" TEXT NOT NULL,
    "adjusted_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    CONSTRAINT "standing_inventory_adjustments_inventory_id_fkey" FOREIGN KEY ("inventory_id") REFERENCES "standing_inventory" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "saved_searches" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "product_lines" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "size_option" TEXT NOT NULL DEFAULT 'STANDARD',
    "available_sizes" JSONB,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "created_by" TEXT
);

-- CreateTable
CREATE TABLE "strap_sign_out_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "strap_uid" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "performed_by" TEXT NOT NULL,
    "performed_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    "expected_return" DATETIME,
    "notes" TEXT,
    CONSTRAINT "strap_sign_out_logs_strap_uid_fkey" FOREIGN KEY ("strap_uid") REFERENCES "straps" ("uid") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_email_idx" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_is_active_idx" ON "users"("role", "is_active");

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
CREATE INDEX "idx_workflows_active" ON "workflows"("product_line", "is_active");

-- CreateIndex
CREATE INDEX "idx_workflows_default" ON "workflows"("product_line", "is_default");

-- CreateIndex
CREATE INDEX "idx_workflows_product_line_id" ON "workflows"("product_line_id");

-- CreateIndex
CREATE INDEX "idx_workflows_status" ON "workflows"("status");

-- CreateIndex
CREATE UNIQUE INDEX "workflows_name_version_key" ON "workflows"("name", "version");

-- CreateIndex
CREATE INDEX "workflow_validations_workflow_id_validation_type_idx" ON "workflow_validations"("workflow_id", "validation_type");

-- CreateIndex
CREATE INDEX "workflow_validations_performed_at_idx" ON "workflow_validations"("performed_at");

-- CreateIndex
CREATE INDEX "idx_straps_status" ON "straps"("status");

-- CreateIndex
CREATE INDEX "idx_straps_workflow" ON "straps"("workflow_id");

-- CreateIndex
CREATE INDEX "straps_order_id_idx" ON "straps"("order_id");

-- CreateIndex
CREATE INDEX "straps_pcb_id_idx" ON "straps"("pcb_id");

-- CreateIndex
CREATE INDEX "idx_straps_priority" ON "straps"("priority", "started_at");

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
CREATE INDEX "inventory_snapshots_created_at_idx" ON "inventory_snapshots"("created_at");

-- CreateIndex
CREATE INDEX "inventory_snapshots_created_by_idx" ON "inventory_snapshots"("created_by");

-- CreateIndex
CREATE UNIQUE INDEX "component_compatibility_component_a_id_component_b_id_key" ON "component_compatibility"("component_a_id", "component_b_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "finished_straps_strap_uid_key" ON "finished_straps"("strap_uid");

-- CreateIndex
CREATE INDEX "finished_straps_completed_at_idx" ON "finished_straps"("completed_at");

-- CreateIndex
CREATE INDEX "finished_straps_is_available_for_orders_idx" ON "finished_straps"("is_available_for_orders");

-- CreateIndex
CREATE INDEX "finished_straps_quality_verified_by_idx" ON "finished_straps"("quality_verified_by");

-- CreateIndex
CREATE INDEX "finished_straps_is_signed_out_idx" ON "finished_straps"("is_signed_out");

-- CreateIndex
CREATE INDEX "standing_inventory_product_line_is_active_idx" ON "standing_inventory"("product_line", "is_active");

-- CreateIndex
CREATE INDEX "standing_inventory_product_line_id_idx" ON "standing_inventory"("product_line_id");

-- CreateIndex
CREATE UNIQUE INDEX "standing_inventory_product_line_size_key" ON "standing_inventory"("product_line", "size");

-- CreateIndex
CREATE INDEX "standing_inventory_adjustments_inventory_id_idx" ON "standing_inventory_adjustments"("inventory_id");

-- CreateIndex
CREATE INDEX "standing_inventory_adjustments_adjusted_at_idx" ON "standing_inventory_adjustments"("adjusted_at");

-- CreateIndex
CREATE INDEX "saved_searches_user_id_idx" ON "saved_searches"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "saved_searches_user_id_name_key" ON "saved_searches"("user_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "product_lines_name_key" ON "product_lines"("name");

-- CreateIndex
CREATE UNIQUE INDEX "product_lines_code_key" ON "product_lines"("code");

-- CreateIndex
CREATE INDEX "product_lines_code_idx" ON "product_lines"("code");

-- CreateIndex
CREATE INDEX "product_lines_is_active_idx" ON "product_lines"("is_active");

-- CreateIndex
CREATE INDEX "strap_sign_out_logs_strap_uid_idx" ON "strap_sign_out_logs"("strap_uid");

-- CreateIndex
CREATE INDEX "strap_sign_out_logs_performed_by_idx" ON "strap_sign_out_logs"("performed_by");

-- CreateIndex
CREATE INDEX "strap_sign_out_logs_performed_at_idx" ON "strap_sign_out_logs"("performed_at");
