-- AlterTable: optional phone number used for sign-in (stored in international form, unique when set)
ALTER TABLE "users" ADD COLUMN "phone" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");
