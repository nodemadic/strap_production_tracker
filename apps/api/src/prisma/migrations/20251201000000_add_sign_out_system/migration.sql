-- Story 5.7: Engineer Sign-Out System
-- Add sign-out tracking fields to FinishedStrap and create StrapSignOutLog table

-- AlterTable: Add sign-out tracking columns to finished_straps
ALTER TABLE "finished_straps" ADD COLUMN "expected_return_date" TIMESTAMP(3),
ADD COLUMN "is_signed_out" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "sign_out_reason" TEXT,
ADD COLUMN "signed_out_at" TIMESTAMP(3),
ADD COLUMN "signed_out_by" TEXT;

-- CreateTable: Sign-out/sign-in audit log
CREATE TABLE "strap_sign_out_logs" (
    "id" TEXT NOT NULL,
    "strap_uid" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "performed_by" TEXT NOT NULL,
    "performed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    "expected_return" TIMESTAMP(3),
    "notes" TEXT,

    CONSTRAINT "strap_sign_out_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: Indexes for efficient querying
CREATE INDEX "strap_sign_out_logs_strap_uid_idx" ON "strap_sign_out_logs"("strap_uid");
CREATE INDEX "strap_sign_out_logs_performed_by_idx" ON "strap_sign_out_logs"("performed_by");
CREATE INDEX "strap_sign_out_logs_performed_at_idx" ON "strap_sign_out_logs"("performed_at");
CREATE INDEX "finished_straps_is_signed_out_idx" ON "finished_straps"("is_signed_out");

-- AddForeignKey: Link signedOutBy to users table
ALTER TABLE "finished_straps" ADD CONSTRAINT "finished_straps_signed_out_by_fkey" FOREIGN KEY ("signed_out_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey: Link strap_sign_out_logs to straps table
ALTER TABLE "strap_sign_out_logs" ADD CONSTRAINT "strap_sign_out_logs_strap_uid_fkey" FOREIGN KEY ("strap_uid") REFERENCES "straps"("uid") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey: Link strap_sign_out_logs to users table
ALTER TABLE "strap_sign_out_logs" ADD CONSTRAINT "strap_sign_out_logs_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
