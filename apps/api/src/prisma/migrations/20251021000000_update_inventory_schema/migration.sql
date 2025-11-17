-- Drop materialized view that depends on components columns
DROP MATERIALIZED VIEW IF EXISTS low_stock_components;

-- AlterEnum: Update AdjustmentType enum
DO $$ BEGIN
  -- Drop the old enum type and create new one with updated values
  ALTER TYPE "AdjustmentType" RENAME TO "AdjustmentType_old";
EXCEPTION
  WHEN undefined_object THEN null;
END $$;

CREATE TYPE "AdjustmentType" AS ENUM ('Increment', 'Decrement', 'Recount', 'Consumption');

-- AlterTable: Update Component columns to use Decimal
ALTER TABLE "components" ALTER COLUMN "current_stock" SET DATA TYPE DECIMAL(10,2);
ALTER TABLE "components" ALTER COLUMN "reorder_threshold" SET DATA TYPE DECIMAL(10,2);

-- Recreate low_stock_components materialized view with new decimal types
CREATE MATERIALIZED VIEW low_stock_components AS
SELECT
    c.*,
    (c.current_stock - c.reorder_threshold) as stock_variance
FROM components c
WHERE c.is_active = true
    AND c.current_stock <= c.reorder_threshold
ORDER BY stock_variance ASC;

-- AlterTable: Update InventoryAdjustment table structure
ALTER TABLE "inventory_adjustments" DROP COLUMN IF EXISTS "quantity";
ALTER TABLE "inventory_adjustments" DROP COLUMN IF EXISTS "notes";

ALTER TABLE "inventory_adjustments" ADD COLUMN "previous_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "inventory_adjustments" ADD COLUMN "new_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "inventory_adjustments" ADD COLUMN "quantity_change" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "inventory_adjustments" ADD COLUMN "reason" TEXT NOT NULL DEFAULT '';

-- Update adjustment_type column to use new enum
ALTER TABLE "inventory_adjustments" ALTER COLUMN "adjustment_type" DROP DEFAULT;
ALTER TABLE "inventory_adjustments" ALTER COLUMN "adjustment_type" TYPE "AdjustmentType" USING "adjustment_type"::text::"AdjustmentType";

-- Drop old enum
DROP TYPE IF EXISTS "AdjustmentType_old";

-- CreateTable: InventorySnapshot
CREATE TABLE "inventory_snapshots" (
    "id" TEXT NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "snapshot_data" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" TEXT NOT NULL,

    CONSTRAINT "inventory_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inventory_snapshots_created_at_idx" ON "inventory_snapshots"("created_at");
CREATE INDEX "inventory_snapshots_created_by_idx" ON "inventory_snapshots"("created_by");

-- AddForeignKey
ALTER TABLE "inventory_snapshots" ADD CONSTRAINT "inventory_snapshots_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
