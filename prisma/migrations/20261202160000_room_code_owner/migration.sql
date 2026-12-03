-- AlterTable: the player picked at random to enter the game room code
ALTER TABLE "matches" ADD COLUMN "room_code_owner_id" UUID;
