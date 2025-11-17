-- AlterTable
ALTER TABLE "component_compatibility" ADD COLUMN     "created_by" TEXT,
ADD COLUMN     "effective_date" TIMESTAMP(3),
ADD COLUMN     "expiry_date" TIMESTAMP(3),
ALTER COLUMN "is_compatible" SET DEFAULT false;

-- AlterTable
ALTER TABLE "inventory_adjustments" ALTER COLUMN "previous_quantity" DROP DEFAULT,
ALTER COLUMN "new_quantity" DROP DEFAULT,
ALTER COLUMN "quantity_change" DROP DEFAULT,
ALTER COLUMN "reason" DROP DEFAULT;

-- AddForeignKey
ALTER TABLE "component_compatibility" ADD CONSTRAINT "component_compatibility_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
