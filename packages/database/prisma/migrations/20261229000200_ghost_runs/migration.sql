-- AlterTable
ALTER TABLE "User" ADD COLUMN "ghosts_allowed" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "duel_rooms" ADD COLUMN "solo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "ghost_room_id" UUID,
ADD COLUMN "ghost_user_id" UUID;

-- AddForeignKey
ALTER TABLE "duel_rooms" ADD CONSTRAINT "duel_rooms_ghost_room_id_fkey" FOREIGN KEY ("ghost_room_id") REFERENCES "duel_rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duel_rooms" ADD CONSTRAINT "duel_rooms_ghost_user_id_fkey" FOREIGN KEY ("ghost_user_id") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
