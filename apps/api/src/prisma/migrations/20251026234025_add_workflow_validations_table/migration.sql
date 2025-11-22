/*
  Warnings:

  - You are about to drop the column `notes` on the `straps` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "public"."idx_workflows_tags";

-- AlterTable
ALTER TABLE "straps" DROP COLUMN "notes",
ALTER COLUMN "scrapped_at" SET DATA TYPE TIMESTAMP(3);

-- CreateTable
CREATE TABLE "workflow_validations" (
    "id" TEXT NOT NULL,
    "workflow_id" TEXT NOT NULL,
    "workflow_version" INTEGER NOT NULL,
    "validation_type" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "errors" JSONB,
    "warnings" JSONB,
    "execution_log" JSONB,
    "performance_metrics" JSONB,
    "performed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "performed_by" TEXT NOT NULL,

    CONSTRAINT "workflow_validations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "workflow_validations_workflow_id_validation_type_idx" ON "workflow_validations"("workflow_id", "validation_type");

-- CreateIndex
CREATE INDEX "workflow_validations_performed_at_idx" ON "workflow_validations"("performed_at");

-- AddForeignKey
ALTER TABLE "workflow_validations" ADD CONSTRAINT "workflow_validations_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_validations" ADD CONSTRAINT "workflow_validations_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
