-- AlterTable
ALTER TABLE "User" ADD COLUMN "time_zone" VARCHAR(64),
ADD COLUMN "start_dismissed_at" TIMESTAMPTZ;
