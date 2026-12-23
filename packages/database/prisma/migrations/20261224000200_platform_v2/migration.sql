-- CreateEnum
CREATE TYPE "CheckerType" AS ENUM ('lines', 'tokens', 'float', 'custom');

-- CreateEnum
CREATE TYPE "DuelSource" AS ENUM ('LOBBY', 'MATCHMAKING');

-- CreateEnum
CREATE TYPE "DuelEndReason" AS ENUM ('SOLVED', 'TIMEOUT', 'RESIGNATION', 'ABANDONED', 'CANCELLED');

-- AlterTable
-- The ladder carries over: duel_elo becomes the Glicko-2 rating.
ALTER TABLE "User" RENAME COLUMN "duel_elo" TO "rating";
ALTER TABLE "User" ALTER COLUMN "rating" SET DATA TYPE DOUBLE PRECISION,
ALTER COLUMN "rating" SET DEFAULT 1200;
ALTER TABLE "User" ADD COLUMN     "bio" VARCHAR(280),
ADD COLUMN     "is_banned" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "last_rated_at" TIMESTAMPTZ,
ADD COLUMN     "peak_rating" DOUBLE PRECISION NOT NULL DEFAULT 1200,
ADD COLUMN     "rating_deviation" DOUBLE PRECISION NOT NULL DEFAULT 350,
ADD COLUMN     "volatility" DOUBLE PRECISION NOT NULL DEFAULT 0.06;

-- AlterTable
-- Tokens issued before rotation existed were never redeemable, so nobody loses a session here.
DELETE FROM "RefreshToken";
ALTER TABLE "RefreshToken" ADD COLUMN     "family_id" UUID NOT NULL,
ADD COLUMN     "used_at" TIMESTAMPTZ,
ADD COLUMN     "user_agent" VARCHAR(255),
ALTER COLUMN "id" SET DEFAULT gen_random_uuid();

-- AlterTable
ALTER TABLE "Problem" ADD COLUMN     "accepted_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "checker_language" "Language",
ADD COLUMN     "checker_source" TEXT,
ADD COLUMN     "checker_type" "CheckerType" NOT NULL DEFAULT 'lines',
ADD COLUMN     "editorial" TEXT,
ADD COLUMN     "float_tolerance" DOUBLE PRECISION NOT NULL DEFAULT 0.000001,
ADD COLUMN     "generator_language" "Language",
ADD COLUMN     "generator_source" TEXT,
ADD COLUMN     "reference_language" "Language",
ADD COLUMN     "reference_source" TEXT,
ADD COLUMN     "submissions_count" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Submission" ADD COLUMN     "passed_tests" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "total_tests" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "test_cases" ADD COLUMN     "explanation" TEXT;

-- AlterTable
ALTER TABLE "submission_test_results" ADD COLUMN     "stderr" TEXT;

-- AlterTable
ALTER TABLE "duel_rooms" ADD COLUMN     "allow_spectators" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "end_reason" "DuelEndReason",
ADD COLUMN     "ends_at" TIMESTAMPTZ,
ADD COLUMN     "rated" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "rematch_code" TEXT,
ADD COLUMN     "season_id" UUID,
ADD COLUMN     "source" "DuelSource" NOT NULL DEFAULT 'LOBBY',
ALTER COLUMN "difficulty" SET DATA TYPE "Difficulty" USING "difficulty"::"Difficulty",
ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMPTZ USING "created_at" AT TIME ZONE 'UTC',
ALTER COLUMN "started_at" SET DATA TYPE TIMESTAMPTZ USING "started_at" AT TIME ZONE 'UTC',
ALTER COLUMN "ended_at" SET DATA TYPE TIMESTAMPTZ USING "ended_at" AT TIME ZONE 'UTC';

-- AlterTable
ALTER TABLE "duel_participants" ADD COLUMN     "seat" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "joined_at" SET DATA TYPE TIMESTAMPTZ USING "joined_at" AT TIME ZONE 'UTC';

-- AlterTable
ALTER TABLE "match_histories" ADD COLUMN     "rated" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "season_id" UUID,
ALTER COLUMN "created_at" SET DATA TYPE TIMESTAMPTZ USING "created_at" AT TIME ZONE 'UTC';

-- CreateTable
CREATE TABLE "solved_problems" (
    "user_id" UUID NOT NULL,
    "problem_id" UUID NOT NULL,
    "solved_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "solved_problems_pkey" PRIMARY KEY ("user_id","problem_id")
);

-- CreateTable
CREATE TABLE "seasons" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "seasons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "season_standings" (
    "season_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "rating" DOUBLE PRECISION NOT NULL,
    "peak_rating" DOUBLE PRECISION NOT NULL,
    "wins" INTEGER NOT NULL DEFAULT 0,
    "losses" INTEGER NOT NULL DEFAULT 0,
    "draws" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "season_standings_pkey" PRIMARY KEY ("season_id","user_id")
);

-- CreateTable
CREATE TABLE "duel_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "room_id" UUID NOT NULL,
    "user_id" UUID,
    "type" VARCHAR(32) NOT NULL,
    "at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "duel_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "duel_snapshots" (
    "id" BIGSERIAL NOT NULL,
    "room_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "at_ms" INTEGER NOT NULL,
    "language" "Language" NOT NULL,
    "source" TEXT NOT NULL,

    CONSTRAINT "duel_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integrity_signals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "room_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" VARCHAR(32) NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "integrity_signals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_achievements" (
    "user_id" UUID NOT NULL,
    "achievement_id" VARCHAR(40) NOT NULL,
    "earned_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_achievements_pkey" PRIMARY KEY ("user_id","achievement_id")
);

-- Job retries could record the same test twice, and duel resolution could run twice. Keep one row each
-- before the unique indexes below.
DELETE FROM "submission_test_results" a USING "submission_test_results" b
WHERE a."submission_id" = b."submission_id" AND a."order_index" = b."order_index" AND a."id" > b."id";
DELETE FROM "match_histories" a USING "match_histories" b
WHERE a."room_id" = b."room_id" AND a."user_id" = b."user_id" AND a."id" > b."id";

-- CreateIndex
CREATE INDEX "solved_problems_problem_id_solved_at_idx" ON "solved_problems"("problem_id", "solved_at");

-- CreateIndex
CREATE UNIQUE INDEX "seasons_number_key" ON "seasons"("number");

-- CreateIndex
CREATE INDEX "season_standings_season_id_rating_idx" ON "season_standings"("season_id", "rating" DESC);

-- CreateIndex
CREATE INDEX "duel_events_room_id_at_idx" ON "duel_events"("room_id", "at");

-- CreateIndex
CREATE INDEX "duel_snapshots_room_id_user_id_at_ms_idx" ON "duel_snapshots"("room_id", "user_id", "at_ms");

-- CreateIndex
CREATE INDEX "integrity_signals_room_id_user_id_idx" ON "integrity_signals"("room_id", "user_id");

-- CreateIndex
CREATE INDEX "integrity_signals_created_at_idx" ON "integrity_signals"("created_at");

-- CreateIndex
CREATE INDEX "User_rating_idx" ON "User"("rating" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_token_hash_key" ON "RefreshToken"("token_hash");

-- CreateIndex
CREATE INDEX "RefreshToken_user_id_idx" ON "RefreshToken"("user_id");

-- CreateIndex
CREATE INDEX "RefreshToken_family_id_idx" ON "RefreshToken"("family_id");

-- CreateIndex
CREATE INDEX "RefreshToken_expires_at_idx" ON "RefreshToken"("expires_at");

-- CreateIndex
CREATE INDEX "Problem_is_published_difficulty_idx" ON "Problem"("is_published", "difficulty");

-- CreateIndex
CREATE INDEX "Submission_user_id_submitted_at_idx" ON "Submission"("user_id", "submitted_at" DESC);

-- CreateIndex
CREATE INDEX "Submission_problem_id_user_id_status_idx" ON "Submission"("problem_id", "user_id", "status");

-- CreateIndex
CREATE INDEX "Submission_room_id_submitted_at_idx" ON "Submission"("room_id", "submitted_at");

-- CreateIndex
CREATE INDEX "Submission_status_submitted_at_idx" ON "Submission"("status", "submitted_at");

-- CreateIndex
CREATE INDEX "Submission_submitted_at_idx" ON "Submission"("submitted_at");

-- CreateIndex
CREATE INDEX "test_cases_problem_id_order_index_idx" ON "test_cases"("problem_id", "order_index");

-- CreateIndex
CREATE INDEX "submission_test_results_test_case_id_idx" ON "submission_test_results"("test_case_id");

-- CreateIndex
CREATE UNIQUE INDEX "submission_test_results_submission_id_order_index_key" ON "submission_test_results"("submission_id", "order_index");

-- CreateIndex
CREATE INDEX "activity_logs_user_id_event_date_idx" ON "activity_logs"("user_id", "event_date");

-- CreateIndex
CREATE INDEX "duel_rooms_status_ends_at_idx" ON "duel_rooms"("status", "ends_at");

-- CreateIndex
CREATE INDEX "duel_rooms_created_at_idx" ON "duel_rooms"("created_at");

-- CreateIndex
CREATE INDEX "duel_participants_user_id_idx" ON "duel_participants"("user_id");

-- CreateIndex
CREATE INDEX "match_histories_user_id_created_at_idx" ON "match_histories"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "match_histories_room_id_user_id_key" ON "match_histories"("room_id", "user_id");

-- AddForeignKey
ALTER TABLE "solved_problems" ADD CONSTRAINT "solved_problems_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "solved_problems" ADD CONSTRAINT "solved_problems_problem_id_fkey" FOREIGN KEY ("problem_id") REFERENCES "Problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "season_standings" ADD CONSTRAINT "season_standings_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "season_standings" ADD CONSTRAINT "season_standings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duel_rooms" ADD CONSTRAINT "duel_rooms_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duel_events" ADD CONSTRAINT "duel_events_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "duel_rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "duel_snapshots" ADD CONSTRAINT "duel_snapshots_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "duel_rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integrity_signals" ADD CONSTRAINT "integrity_signals_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "duel_rooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integrity_signals" ADD CONSTRAINT "integrity_signals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_histories" ADD CONSTRAINT "match_histories_season_id_fkey" FOREIGN KEY ("season_id") REFERENCES "seasons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_achievements" ADD CONSTRAINT "user_achievements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill -------------------------------------------------------------------------------------------

UPDATE "User" SET "peak_rating" = GREATEST("rating", 1200);
UPDATE "User" u SET "peak_rating" = GREATEST(u."peak_rating", m.peak), "last_rated_at" = m.last_at
FROM (SELECT "user_id", MAX("new_elo") AS peak, MAX("created_at") AS last_at FROM "match_histories" GROUP BY 1) m
WHERE m."user_id" = u."id";

INSERT INTO "solved_problems" ("user_id", "problem_id", "solved_at")
SELECT "user_id", "problem_id", MIN("submitted_at") FROM "Submission"
WHERE "status" = 'accepted' AND "user_id" IS NOT NULL GROUP BY 1, 2;
UPDATE "User" u SET "problems_solved_count" = s.n
FROM (SELECT "user_id", COUNT(*)::int AS n FROM "solved_problems" GROUP BY 1) s WHERE s."user_id" = u."id";

-- Crashed judgings used a status the enum never had and stayed in flight forever.
UPDATE "Submission" SET "status" = 'system_error', "judged_at" = now()
WHERE "status" IN ('pending', 'queued', 'running');
UPDATE "Submission" s SET "passed_tests" = r.passed
FROM (SELECT "submission_id", COUNT(*) FILTER (WHERE "status" = 'accepted')::int AS passed
      FROM "submission_test_results" GROUP BY 1) r WHERE r."submission_id" = s."id";
UPDATE "Submission" s SET "total_tests" = t.n
FROM (SELECT "problem_id", COUNT(*)::int AS n FROM "test_cases" GROUP BY 1) t WHERE t."problem_id" = s."problem_id";
UPDATE "Problem" p SET "submissions_count" = s.n, "accepted_count" = s.ac
FROM (SELECT "problem_id", COUNT(*)::int AS n, COUNT(*) FILTER (WHERE "status" = 'accepted')::int AS ac
      FROM "Submission" GROUP BY 1) s WHERE s."problem_id" = p."id";

UPDATE "duel_participants" p SET "seat" = 1 FROM "duel_rooms" r
WHERE r."id" = p."room_id" AND r."creator_id" <> p."user_id";
UPDATE "duel_rooms" SET "ends_at" = "started_at" + make_interval(mins => "duration_mins") WHERE "started_at" IS NOT NULL;
UPDATE "duel_rooms" r SET "rated" = true, "end_reason" = 'SOLVED'
WHERE EXISTS (SELECT 1 FROM "match_histories" m WHERE m."room_id" = r."id");
-- The timer was never enforced, so abandoned duels are still marked as running.
UPDATE "duel_rooms" SET "status" = 'FINISHED', "end_reason" = 'TIMEOUT', "ended_at" = "ends_at"
WHERE "status" = 'ONGOING';
UPDATE "duel_rooms" SET "status" = 'CANCELLED', "end_reason" = 'CANCELLED', "ended_at" = now()
WHERE "status" = 'WAITING';
