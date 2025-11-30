-- CreateEnum
CREATE TYPE "SizeOption" AS ENUM ('STANDARD', 'ONE_SIZE');

-- CreateTable
CREATE TABLE "product_lines" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" VARCHAR(10) NOT NULL,
    "size_option" "SizeOption" NOT NULL DEFAULT 'STANDARD',
    "available_sizes" JSONB,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_by" TEXT,

    CONSTRAINT "product_lines_pkey" PRIMARY KEY ("id")
);

-- AddColumn: Add productLineId to workflows
ALTER TABLE "workflows" ADD COLUMN "product_line_id" TEXT;

-- AddColumn: Add productLineId to standing_inventory
ALTER TABLE "standing_inventory" ADD COLUMN "product_line_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "product_lines_name_key" ON "product_lines"("name");

-- CreateIndex
CREATE UNIQUE INDEX "product_lines_code_key" ON "product_lines"("code");

-- CreateIndex
CREATE INDEX "product_lines_code_idx" ON "product_lines"("code");

-- CreateIndex
CREATE INDEX "product_lines_is_active_idx" ON "product_lines"("is_active");

-- CreateIndex: workflows product_line_id
CREATE INDEX "idx_workflows_product_line_id" ON "workflows"("product_line_id");

-- CreateIndex: standing_inventory product_line_id
CREATE INDEX "standing_inventory_product_line_id_idx" ON "standing_inventory"("product_line_id");

-- AddForeignKey
ALTER TABLE "workflows" ADD CONSTRAINT "workflows_product_line_id_fkey" FOREIGN KEY ("product_line_id") REFERENCES "product_lines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "standing_inventory" ADD CONSTRAINT "standing_inventory_product_line_id_fkey" FOREIGN KEY ("product_line_id") REFERENCES "product_lines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_lines" ADD CONSTRAINT "product_lines_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
