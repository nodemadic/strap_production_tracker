-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "change_history" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "estimated_delivery" TIMESTAMP(3),
ADD COLUMN     "shipping_info" JSONB;
