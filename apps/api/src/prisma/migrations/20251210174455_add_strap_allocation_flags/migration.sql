-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_saved_searches" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "saved_searches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_saved_searches" ("created_at", "filters", "id", "name", "updated_at", "user_id") SELECT "created_at", "filters", "id", "name", "updated_at", "user_id" FROM "saved_searches";
DROP TABLE "saved_searches";
ALTER TABLE "new_saved_searches" RENAME TO "saved_searches";
CREATE INDEX "saved_searches_user_id_idx" ON "saved_searches"("user_id");
CREATE UNIQUE INDEX "saved_searches_user_id_name_key" ON "saved_searches"("user_id", "name");
CREATE TABLE "new_straps" (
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
    "is_allocated" BOOLEAN NOT NULL DEFAULT false,
    "is_signed_out" BOOLEAN NOT NULL DEFAULT false,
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
INSERT INTO "new_straps" ("assigned_to", "completed_at", "completed_by", "components", "created_at", "created_by", "current_step_index", "order_id", "pcb_id", "priority", "production_notes", "scrap_reason", "scrapped_at", "size", "started_at", "status", "step_history", "uid", "updated_at", "workflow_id", "workflow_snapshot", "workflow_version") SELECT "assigned_to", "completed_at", "completed_by", "components", "created_at", "created_by", "current_step_index", "order_id", "pcb_id", "priority", "production_notes", "scrap_reason", "scrapped_at", "size", "started_at", "status", "step_history", "uid", "updated_at", "workflow_id", "workflow_snapshot", "workflow_version" FROM "straps";
DROP TABLE "straps";
ALTER TABLE "new_straps" RENAME TO "straps";
CREATE INDEX "idx_straps_status" ON "straps"("status");
CREATE INDEX "idx_straps_workflow" ON "straps"("workflow_id");
CREATE INDEX "straps_order_id_idx" ON "straps"("order_id");
CREATE INDEX "straps_pcb_id_idx" ON "straps"("pcb_id");
CREATE INDEX "idx_straps_priority" ON "straps"("priority", "started_at");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
