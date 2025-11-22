-- CreateTable
CREATE TABLE "finished_straps" (
    "id" TEXT NOT NULL,
    "strap_uid" VARCHAR(50) NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL,
    "quality_verified_by" TEXT NOT NULL,
    "completion_metrics" JSONB NOT NULL,
    "component_snapshot" JSONB NOT NULL,
    "is_available_for_orders" BOOLEAN NOT NULL DEFAULT true,
    "quarantine_reason" TEXT,
    "quarantined_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "finished_straps_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "finished_straps_strap_uid_key" ON "finished_straps"("strap_uid");

-- CreateIndex
CREATE INDEX "finished_straps_completed_at_idx" ON "finished_straps"("completed_at");

-- CreateIndex
CREATE INDEX "finished_straps_is_available_for_orders_idx" ON "finished_straps"("is_available_for_orders");

-- CreateIndex
CREATE INDEX "finished_straps_quality_verified_by_idx" ON "finished_straps"("quality_verified_by");

-- AddForeignKey
ALTER TABLE "finished_straps" ADD CONSTRAINT "finished_straps_strap_uid_fkey" FOREIGN KEY ("strap_uid") REFERENCES "straps"("uid") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finished_straps" ADD CONSTRAINT "finished_straps_quality_verified_by_fkey" FOREIGN KEY ("quality_verified_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
