-- CreateEnum
CREATE TYPE "TrackingMode" AS ENUM ('TOTAL', 'PER_SIZE');

-- CreateTable
CREATE TABLE "standing_inventory" (
    "id" TEXT NOT NULL,
    "product_line" TEXT NOT NULL,
    "target_count" INTEGER NOT NULL,
    "current_count" INTEGER NOT NULL DEFAULT 0,
    "tracking_mode" "TrackingMode" NOT NULL,
    "size" VARCHAR(10),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "standing_inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "standing_inventory_adjustments" (
    "id" TEXT NOT NULL,
    "inventory_id" TEXT NOT NULL,
    "previous_count" INTEGER NOT NULL,
    "new_count" INTEGER NOT NULL,
    "adjusted_by" TEXT NOT NULL,
    "adjusted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,

    CONSTRAINT "standing_inventory_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "standing_inventory_product_line_is_active_idx" ON "standing_inventory"("product_line", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "standing_inventory_product_line_size_key" ON "standing_inventory"("product_line", "size");

-- CreateIndex
CREATE INDEX "standing_inventory_adjustments_inventory_id_idx" ON "standing_inventory_adjustments"("inventory_id");

-- CreateIndex
CREATE INDEX "standing_inventory_adjustments_adjusted_at_idx" ON "standing_inventory_adjustments"("adjusted_at");

-- AddForeignKey
ALTER TABLE "standing_inventory_adjustments" ADD CONSTRAINT "standing_inventory_adjustments_inventory_id_fkey" FOREIGN KEY ("inventory_id") REFERENCES "standing_inventory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "standing_inventory_adjustments" ADD CONSTRAINT "standing_inventory_adjustments_adjusted_by_fkey" FOREIGN KEY ("adjusted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
