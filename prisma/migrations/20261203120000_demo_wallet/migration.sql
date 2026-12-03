CREATE TYPE "demo_deposit_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "demo_wallet_entry_type" AS ENUM ('ADMIN_CREDIT', 'DEMO_DEPOSIT', 'MATCH_STAKE', 'MATCH_REFUND', 'MATCH_PRIZE', 'PAYOUT', 'ADMIN_DEBIT');

CREATE TABLE "demo_deposit_requests" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "reference" TEXT NOT NULL,
  "proof_storage_path" TEXT,
  "status" "demo_deposit_status" NOT NULL DEFAULT 'PENDING',
  "reviewed_by" UUID,
  "reviewed_at" TIMESTAMP(3),
  "review_note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "demo_deposit_requests_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "demo_deposit_requests_reference_key" ON "demo_deposit_requests"("reference");
CREATE INDEX "demo_deposit_requests_status_created_at_idx" ON "demo_deposit_requests"("status", "created_at");
CREATE INDEX "demo_deposit_requests_user_id_created_at_idx" ON "demo_deposit_requests"("user_id", "created_at" DESC);
ALTER TABLE "demo_deposit_requests" ADD CONSTRAINT "demo_deposit_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "demo_deposit_requests" ADD CONSTRAINT "demo_deposit_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "demo_wallet_entries" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "type" "demo_wallet_entry_type" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "reference" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "demo_wallet_entries_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "demo_wallet_entries_reference_key" ON "demo_wallet_entries"("reference");
CREATE INDEX "demo_wallet_entries_user_id_created_at_idx" ON "demo_wallet_entries"("user_id", "created_at" DESC);
ALTER TABLE "demo_wallet_entries" ADD CONSTRAINT "demo_wallet_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Wallet history is append-only, mirroring admin and match audit history.
CREATE FUNCTION prevent_demo_wallet_entry_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'demo wallet entries are append-only';
END;
$$;
CREATE TRIGGER demo_wallet_entries_immutable BEFORE UPDATE OR DELETE ON "demo_wallet_entries" FOR EACH ROW EXECUTE FUNCTION prevent_demo_wallet_entry_mutation();

CREATE TABLE "demo_payout_requests" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "status" "demo_deposit_status" NOT NULL DEFAULT 'PENDING',
  "reviewed_by" UUID,
  "reviewed_at" TIMESTAMP(3),
  "review_note" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "demo_payout_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "demo_payout_requests_status_created_at_idx" ON "demo_payout_requests"("status", "created_at");
CREATE INDEX "demo_payout_requests_user_id_created_at_idx" ON "demo_payout_requests"("user_id", "created_at" DESC);
ALTER TABLE "demo_payout_requests" ADD CONSTRAINT "demo_payout_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "demo_payout_requests" ADD CONSTRAINT "demo_payout_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
