-- AlterTable
ALTER TABLE "pcbs" ADD COLUMN     "firmware_version" VARCHAR(50),
ADD COLUMN     "flashed_at" TIMESTAMP(3),
ADD COLUMN     "flashed_by" TEXT,
ADD COLUMN     "quarantine_reason" TEXT,
ADD COLUMN     "test_results" JSONB,
ADD COLUMN     "tested_at" TIMESTAMP(3),
ADD COLUMN     "tested_by" TEXT,
ALTER COLUMN "test_status" DROP NOT NULL,
ALTER COLUMN "test_status" DROP DEFAULT;

-- AddForeignKey
ALTER TABLE "pcbs" ADD CONSTRAINT "pcbs_flashed_by_fkey" FOREIGN KEY ("flashed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pcbs" ADD CONSTRAINT "pcbs_tested_by_fkey" FOREIGN KEY ("tested_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
