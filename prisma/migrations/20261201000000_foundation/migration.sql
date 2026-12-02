-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('PLAYER', 'ADMIN', 'SUPER_ADMIN');

-- CreateEnum
CREATE TYPE "account_status" AS ENUM ('ACTIVE', 'RESTRICTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "match_status" AS ENUM ('CREATED', 'WAITING_FOR_PLAYERS', 'READY', 'STARTING', 'IN_PROGRESS', 'AWAITING_RESULT', 'AWAITING_VERIFICATION', 'VERIFIED', 'DISPUTED', 'UNDER_ADMIN_REVIEW', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "verification_status" AS ENUM ('PENDING', 'PASSED', 'NEEDS_REVIEW', 'FAILED', 'OVERRIDDEN');

-- CreateEnum
CREATE TYPE "match_outcome" AS ENUM ('PLAYER1_WIN', 'PLAYER2_WIN', 'DRAW', 'VOID');

-- CreateEnum
CREATE TYPE "evidence_kind" AS ENUM ('SCREENSHOT', 'VIDEO');

-- CreateEnum
CREATE TYPE "dispute_reason" AS ENUM ('WRONG_WINNER', 'INCORRECT_SCREENSHOT', 'FAKE_EVIDENCE', 'INCOMPLETE_MATCH', 'IDENTITY_MISMATCH', 'OTHER');

-- CreateEnum
CREATE TYPE "dispute_status" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'EVIDENCE_REQUESTED', 'RESOLVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "transaction_type" AS ENUM ('ENTRY_FEE', 'PRIZE', 'REFUND', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "transaction_status" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'REFUNDED');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "user_role" NOT NULL DEFAULT 'PLAYER',
    "status" "account_status" NOT NULL DEFAULT 'ACTIVE',
    "status_reason" TEXT,
    "status_changed_at" TIMESTAMP(3),
    "status_changed_by" UUID,
    "session_version" INTEGER NOT NULL DEFAULT 0,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "player_profiles" (
    "user_id" UUID NOT NULL,
    "username" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "game_name" TEXT,
    "player_code" TEXT NOT NULL,
    "avatar_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "player_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "player_statistics" (
    "user_id" UUID NOT NULL,
    "matches_played" INTEGER NOT NULL DEFAULT 0,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "losses" INTEGER NOT NULL DEFAULT 0,
    "draws" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "player_statistics_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "matches" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "status" "match_status" NOT NULL DEFAULT 'CREATED',
    "created_by" UUID NOT NULL,
    "rules" JSONB NOT NULL DEFAULT '{}',
    "entry_fee" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ready_at" TIMESTAMP(3),
    "started_at" TIMESTAMP(3),
    "result_deadline_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "cancelled_at" TIMESTAMP(3),
    "cancelled_by" UUID,
    "cancel_reason" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_players" (
    "match_id" UUID NOT NULL,
    "slot" SMALLINT NOT NULL,
    "user_id" UUID NOT NULL,
    "game_name" TEXT NOT NULL,
    "is_ready" BOOLEAN NOT NULL DEFAULT false,
    "ready_at" TIMESTAMP(3),
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_players_pkey" PRIMARY KEY ("match_id","slot")
);

-- CreateTable
CREATE TABLE "match_results" (
    "id" UUID NOT NULL,
    "match_id" UUID NOT NULL,
    "submitted_by" UUID NOT NULL,
    "declared_winner_id" UUID,
    "declared_outcome" "match_outcome" NOT NULL,
    "declaration" TEXT,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verification_status" "verification_status" NOT NULL DEFAULT 'PENDING',
    "verification_details" JSONB NOT NULL DEFAULT '{}',
    "verified_at" TIMESTAMP(3),
    "final_outcome" "match_outcome",
    "final_winner_id" UUID,
    "finalized_at" TIMESTAMP(3),
    "finalized_by" UUID,

    CONSTRAINT "match_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_disputes" (
    "id" UUID NOT NULL,
    "match_id" UUID NOT NULL,
    "raised_by" UUID NOT NULL,
    "reason" "dispute_reason" NOT NULL,
    "explanation" TEXT NOT NULL,
    "status" "dispute_status" NOT NULL DEFAULT 'SUBMITTED',
    "resolution" TEXT,
    "resolved_by" UUID,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "match_disputes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_evidence" (
    "id" UUID NOT NULL,
    "match_id" UUID NOT NULL,
    "result_id" UUID,
    "dispute_id" UUID,
    "uploaded_by" UUID NOT NULL,
    "kind" "evidence_kind" NOT NULL,
    "storage_path" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" BIGINT NOT NULL,
    "sha256" TEXT,
    "ocr_text" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "match_id" UUID NOT NULL,
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "from_status" "match_status",
    "to_status" "match_status",
    "details" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "link" TEXT,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "match_id" UUID,
    "type" "transaction_type" NOT NULL,
    "status" "transaction_status" NOT NULL DEFAULT 'PENDING',
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "provider" TEXT,
    "provider_reference" TEXT,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "updated_by" UUID,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "admin_actions" (
    "id" BIGSERIAL NOT NULL,
    "admin_id" UUID,
    "action" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT,
    "reason" TEXT,
    "details" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "users_role_status_idx" ON "users"("role", "status");

-- CreateIndex
CREATE INDEX "users_created_at_idx" ON "users"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "player_profiles_username_key" ON "player_profiles"("username");

-- CreateIndex
CREATE UNIQUE INDEX "player_profiles_player_code_key" ON "player_profiles"("player_code");

-- CreateIndex
CREATE INDEX "player_statistics_wins_idx" ON "player_statistics"("wins" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "matches_code_key" ON "matches"("code");

-- CreateIndex
CREATE INDEX "matches_status_created_at_idx" ON "matches"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "matches_created_by_idx" ON "matches"("created_by");

-- CreateIndex
CREATE INDEX "match_players_user_id_joined_at_idx" ON "match_players"("user_id", "joined_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "match_players_match_id_user_id_key" ON "match_players"("match_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "match_results_match_id_key" ON "match_results"("match_id");

-- CreateIndex
CREATE INDEX "match_results_verification_status_submitted_at_idx" ON "match_results"("verification_status", "submitted_at");

-- CreateIndex
CREATE INDEX "match_disputes_match_id_idx" ON "match_disputes"("match_id");

-- CreateIndex
CREATE INDEX "match_disputes_status_created_at_idx" ON "match_disputes"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "match_evidence_storage_path_key" ON "match_evidence"("storage_path");

-- CreateIndex
CREATE INDEX "match_evidence_match_id_created_at_idx" ON "match_evidence"("match_id", "created_at");

-- CreateIndex
CREATE INDEX "match_evidence_sha256_idx" ON "match_evidence"("sha256");

-- CreateIndex
CREATE INDEX "match_audit_logs_match_id_created_at_idx" ON "match_audit_logs"("match_id", "created_at");

-- CreateIndex
CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "notifications_user_id_read_at_idx" ON "notifications"("user_id", "read_at");

-- CreateIndex
CREATE UNIQUE INDEX "transactions_provider_reference_key" ON "transactions"("provider_reference");

-- CreateIndex
CREATE UNIQUE INDEX "transactions_idempotency_key_key" ON "transactions"("idempotency_key");

-- CreateIndex
CREATE INDEX "transactions_user_id_created_at_idx" ON "transactions"("user_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "transactions_match_id_idx" ON "transactions"("match_id");

-- CreateIndex
CREATE INDEX "admin_actions_created_at_idx" ON "admin_actions"("created_at" DESC);

-- CreateIndex
CREATE INDEX "admin_actions_target_type_target_id_idx" ON "admin_actions"("target_type", "target_id");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_status_changed_by_fkey" FOREIGN KEY ("status_changed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_profiles" ADD CONSTRAINT "player_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "player_statistics" ADD CONSTRAINT "player_statistics_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_cancelled_by_fkey" FOREIGN KEY ("cancelled_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_declared_winner_id_fkey" FOREIGN KEY ("declared_winner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_final_winner_id_fkey" FOREIGN KEY ("final_winner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_finalized_by_fkey" FOREIGN KEY ("finalized_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_disputes" ADD CONSTRAINT "match_disputes_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_disputes" ADD CONSTRAINT "match_disputes_raised_by_fkey" FOREIGN KEY ("raised_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_disputes" ADD CONSTRAINT "match_disputes_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_evidence" ADD CONSTRAINT "match_evidence_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_evidence" ADD CONSTRAINT "match_evidence_result_id_fkey" FOREIGN KEY ("result_id") REFERENCES "match_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_evidence" ADD CONSTRAINT "match_evidence_dispute_id_fkey" FOREIGN KEY ("dispute_id") REFERENCES "match_disputes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_evidence" ADD CONSTRAINT "match_evidence_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_audit_logs" ADD CONSTRAINT "match_audit_logs_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_audit_logs" ADD CONSTRAINT "match_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "platform_settings" ADD CONSTRAINT "platform_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- =====================================================================================================
-- Integrity rules written by hand (Prisma's schema language cannot express these).
-- They hold no matter which code path writes to the database.
-- =====================================================================================================

-- Formats and ranges.
ALTER TABLE "users" ADD CONSTRAINT "users_email_check" CHECK ("email" = lower("email") AND char_length("email") BETWEEN 3 AND 254);
ALTER TABLE "player_profiles" ADD CONSTRAINT "player_profiles_username_check" CHECK ("username" ~ '^[a-z0-9_]{3,20}$');
ALTER TABLE "player_profiles" ADD CONSTRAINT "player_profiles_display_name_check" CHECK (char_length(btrim("display_name")) BETWEEN 2 AND 40);
ALTER TABLE "player_profiles" ADD CONSTRAINT "player_profiles_game_name_check" CHECK ("game_name" IS NULL OR char_length(btrim("game_name")) BETWEEN 2 AND 30);
ALTER TABLE "player_profiles" ADD CONSTRAINT "player_profiles_player_code_check" CHECK ("player_code" ~ '^P[0-9A-Z]{8}$');
ALTER TABLE "matches" ADD CONSTRAINT "matches_code_check" CHECK ("code" ~ '^[0-9A-Z]{8}$');
ALTER TABLE "matches" ADD CONSTRAINT "matches_entry_fee_check" CHECK ("entry_fee" >= 0);
ALTER TABLE "matches" ADD CONSTRAINT "matches_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$');
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_amount_check" CHECK ("amount" > 0);
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$');
ALTER TABLE "match_evidence" ADD CONSTRAINT "match_evidence_size_check" CHECK ("size_bytes" > 0);
ALTER TABLE "match_evidence" ADD CONSTRAINT "match_evidence_sha256_check" CHECK ("sha256" IS NULL OR "sha256" ~ '^[0-9a-f]{64}$');
ALTER TABLE "match_disputes" ADD CONSTRAINT "match_disputes_explanation_check" CHECK (char_length(btrim("explanation")) BETWEEN 10 AND 2000);
-- Notification links are in-app paths only, never external addresses.
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_link_check" CHECK ("link" IS NULL OR ("link" ~ '^/[^/\\]' AND char_length("link") <= 300));

-- A match has exactly two slots.
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_slot_check" CHECK ("slot" IN (1, 2));

-- Statistics can never go negative and must always add up.
ALTER TABLE "player_statistics" ADD CONSTRAINT "player_statistics_non_negative_check" CHECK ("matches_played" >= 0 AND "wins" >= 0 AND "losses" >= 0 AND "draws" >= 0);
ALTER TABLE "player_statistics" ADD CONSTRAINT "player_statistics_totals_check" CHECK ("wins" + "losses" + "draws" = "matches_played");

-- A result is either fully finalised or not at all.
ALTER TABLE "match_results" ADD CONSTRAINT "match_results_final_check" CHECK (("final_outcome" IS NULL) = ("finalized_at" IS NULL));

-- Only one open dispute per match at a time.
CREATE UNIQUE INDEX "match_disputes_one_active_idx" ON "match_disputes" ("match_id") WHERE "status" IN ('SUBMITTED', 'UNDER_REVIEW', 'EVIDENCE_REQUESTED');

-- Match status may only move along the allowed path (the same table as lib/matches.ts).
CREATE FUNCTION enforce_match_transition() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  allowed text[];
BEGIN
  IF NEW."status" = OLD."status" THEN
    RETURN NEW;
  END IF;
  allowed := CASE OLD."status"
    WHEN 'CREATED' THEN ARRAY['WAITING_FOR_PLAYERS', 'CANCELLED']
    WHEN 'WAITING_FOR_PLAYERS' THEN ARRAY['READY', 'CANCELLED']
    WHEN 'READY' THEN ARRAY['STARTING', 'WAITING_FOR_PLAYERS', 'CANCELLED']
    WHEN 'STARTING' THEN ARRAY['IN_PROGRESS', 'CANCELLED']
    WHEN 'IN_PROGRESS' THEN ARRAY['AWAITING_RESULT', 'UNDER_ADMIN_REVIEW', 'CANCELLED']
    WHEN 'AWAITING_RESULT' THEN ARRAY['AWAITING_VERIFICATION', 'UNDER_ADMIN_REVIEW', 'CANCELLED']
    WHEN 'AWAITING_VERIFICATION' THEN ARRAY['VERIFIED', 'DISPUTED', 'UNDER_ADMIN_REVIEW']
    WHEN 'VERIFIED' THEN ARRAY['COMPLETED', 'DISPUTED']
    WHEN 'DISPUTED' THEN ARRAY['UNDER_ADMIN_REVIEW']
    WHEN 'UNDER_ADMIN_REVIEW' THEN ARRAY['COMPLETED', 'CANCELLED', 'AWAITING_RESULT']
    ELSE ARRAY[]::text[]
  END;
  IF NOT (NEW."status"::text = ANY (allowed)) THEN
    RAISE EXCEPTION 'A match cannot move from % to %', OLD."status", NEW."status" USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "matches_enforce_transition" BEFORE UPDATE OF "status" ON "matches" FOR EACH ROW EXECUTE FUNCTION enforce_match_transition();

-- Audit history can be added to, but never edited or removed.
CREATE FUNCTION forbid_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Audit records cannot be changed or deleted' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER "match_audit_logs_immutable" BEFORE UPDATE OR DELETE ON "match_audit_logs" FOR EACH ROW EXECUTE FUNCTION forbid_audit_change();
CREATE TRIGGER "admin_actions_immutable" BEFORE UPDATE OR DELETE ON "admin_actions" FOR EACH ROW EXECUTE FUNCTION forbid_audit_change();
