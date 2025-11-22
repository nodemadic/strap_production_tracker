-- AlterTable
ALTER TABLE "components" ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "sub_category" TEXT,
ADD COLUMN     "unit_of_measure" TEXT NOT NULL DEFAULT 'ea';
