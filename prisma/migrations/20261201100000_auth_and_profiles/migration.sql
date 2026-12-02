-- AlterTable
ALTER TABLE "player_profiles" ADD COLUMN     "game_name_changed_at" TIMESTAMP(3),
ADD COLUMN     "username_changed_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_user_id_idx" ON "password_reset_tokens"("user_id");

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- A reset token hash is a SHA-256 hex digest.
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_hash_check" CHECK ("token_hash" ~ '^[0-9a-f]{64}$');
-- Profile pictures are served by this app only (never an external address).
ALTER TABLE "player_profiles" ADD CONSTRAINT "player_profiles_avatar_check" CHECK ("avatar_url" IS NULL OR "avatar_url" ~ '^/api/avatars/[A-Za-z0-9._-]+$');
