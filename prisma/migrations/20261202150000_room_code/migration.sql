-- AlterTable: room code entered by the host, when it was entered, and the 3-minute deadline to enter it
ALTER TABLE "matches" ADD COLUMN "room_code" TEXT,
ADD COLUMN "room_code_set_at" TIMESTAMP(3),
ADD COLUMN "room_deadline_at" TIMESTAMP(3);
