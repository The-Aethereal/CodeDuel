-- Fills a seeded database to the size of the launch: 1,000 players, 50,000 practice submissions and 5,000
-- finished duels over the last year. For measuring only, never for a site that people use.
--
--   docker compose exec -T postgres psql -U codeduel -d codeduel_load < scripts/load-data.sql
\set ON_ERROR_STOP on
BEGIN; -- all of it or nothing
DO $$ BEGIN
  IF current_database() <> 'codeduel_load' THEN
    RAISE EXCEPTION 'This fills a database with invented players. It only runs in one called codeduel_load, not in %', current_database();
  END IF;
END $$;
SELECT setseed(0.42);
CREATE TEMP TABLE p ON COMMIT PRESERVE ROWS AS SELECT id, difficulty, row_number() OVER (ORDER BY id) AS n, (SELECT count(*)::int FROM test_cases t WHERE t.problem_id = "Problem".id) AS tests FROM "Problem" WHERE is_published;
CREATE TEMP TABLE u ON COMMIT PRESERVE ROWS AS SELECT gen_random_uuid() AS id, n FROM generate_series(1, 1000) n;
INSERT INTO "User" (id, email, username, created_at, rating, rating_deviation, peak_rating, last_rated_at)
SELECT id, 'crowd_' || n || '@example.com', 'crowd_' || n, now() - random() * interval '300 days', 900 + random() * 900, 60 + random() * 120, 1850, now() - random() * interval '60 days' FROM u;

-- A few people do most of the work, as everywhere.
CREATE TEMP TABLE s ON COMMIT PRESERVE ROWS AS
SELECT gen_random_uuid() AS id, 1 + floor(1000 * power(random(), 2.2))::int AS un, 1 + floor((SELECT count(*) FROM p) * random())::int AS pn, random() AS luck, now() - power(random(), 1.5) * interval '365 days' AS at
FROM generate_series(1, 50000);
INSERT INTO "Submission" (id, user_id, problem_id, language, source_code, status, score, passed_tests, total_tests, exec_time_ms, memory_used_mb, submitted_at, judged_at)
SELECT s.id, u.id, p.id, (ARRAY['cpp','python','java'])[1 + floor(random() * 3)::int]::"Language", repeat('// some line of a solution' || chr(10), 40),
  (CASE WHEN luck < 0.42 THEN 'accepted' WHEN luck < 0.85 THEN 'wrong_answer' ELSE 'time_limit_exceeded' END)::"SubmissionStatus",
  CASE WHEN luck < 0.42 THEN 100 ELSE 30 END, CASE WHEN luck < 0.42 THEN tests ELSE tests / 3 END, tests, 40, 12, at, at + interval '3 seconds'
FROM s JOIN u ON u.n = un JOIN p ON p.n = pn;
INSERT INTO submission_test_results (submission_id, test_case_id, status, exec_time_ms, order_index)
SELECT s.id, t.id, 'accepted', 5, t.order_index FROM s JOIN p ON p.n = pn JOIN test_cases t ON t.problem_id = p.id WHERE t.order_index < 10;
INSERT INTO solved_problems (user_id, problem_id, solved_at)
SELECT u.id, p.id, min(at) FROM s JOIN u ON u.n = un JOIN p ON p.n = pn WHERE luck < 0.42 GROUP BY 1, 2;
UPDATE "User" SET problems_solved_count = c.n FROM (SELECT user_id, count(*)::int AS n FROM solved_problems GROUP BY 1) c WHERE c.user_id = "User".id;

CREATE TEMP TABLE d ON COMMIT PRESERVE ROWS AS
SELECT gen_random_uuid() AS id, n, a, 1 + (a + 1 + floor(random() * 990)::int) % 1000 AS b, 1 + floor((SELECT count(*) FROM p) * random())::int AS pn, now() - random() * interval '180 days' AS at
FROM (SELECT n, 1 + floor(1000 * power(random(), 1.6))::int AS a FROM generate_series(1, 5000) n) x;
INSERT INTO duel_rooms (id, code, difficulty, duration_mins, status, rated, problem_id, creator_id, season_id, created_at, started_at, ends_at, ended_at, winner_id, end_reason)
SELECT d.id, 'L' || upper(lpad(to_hex(d.n), 5, '0')), p.difficulty, 30, 'FINISHED', true, p.id, ua.id, (SELECT id FROM seasons WHERE is_active LIMIT 1), at, at, at + interval '30 minutes', at + interval '14 minutes', ua.id, 'SOLVED'
FROM d JOIN p ON p.n = pn JOIN u ua ON ua.n = a;
INSERT INTO duel_participants (room_id, user_id, seat) SELECT d.id, u.id, 0 FROM d JOIN u ON u.n = a UNION ALL SELECT d.id, u.id, 1 FROM d JOIN u ON u.n = b;
INSERT INTO match_histories (user_id, opponent_id, room_id, season_id, result, rated, elo_change, new_elo, created_at)
SELECT x.me, x.them, x.id, (SELECT id FROM seasons WHERE is_active LIMIT 1), x.result, true, x.change, 1200 + x.change, at + interval '14 minutes'
FROM (SELECT d.id, d.at, ua.id AS me, ub.id AS them, 'win' AS result, 12 AS change FROM d JOIN u ua ON ua.n = a JOIN u ub ON ub.n = b
  UNION ALL SELECT d.id, d.at, ub.id, ua.id, 'loss', -12 FROM d JOIN u ua ON ua.n = a JOIN u ub ON ub.n = b) x;
INSERT INTO "Submission" (user_id, problem_id, room_id, language, source_code, status, score, passed_tests, total_tests, submitted_at, judged_at)
SELECT u.id, p.id, d.id, 'cpp', repeat('// a line of a duel' || chr(10), 40), 'accepted', 100, tests, tests, at + interval '14 minutes', at + interval '14 minutes 3 seconds' FROM d JOIN u ON u.n = a JOIN p ON p.n = pn;
INSERT INTO duel_snapshots (room_id, user_id, at_ms, language, source)
SELECT d.id, u.id, f * 4000, 'cpp', repeat('// typing' || chr(10), 1 + f) FROM d JOIN u ON u.n IN (a, b) CROSS JOIN generate_series(0, 40) f WHERE d.n <= 1000;
INSERT INTO season_standings (season_id, user_id, rating, peak_rating, wins, losses)
SELECT (SELECT id FROM seasons WHERE is_active LIMIT 1), "User".id, rating, peak_rating, 5, 5 FROM "User" JOIN u ON u.id = "User".id ON CONFLICT DO NOTHING;
UPDATE "Problem" SET submissions_count = c.n, accepted_count = c.ac FROM (SELECT problem_id, count(*)::int AS n, count(*) FILTER (WHERE status = 'accepted')::int AS ac FROM "Submission" GROUP BY 1) c WHERE c.problem_id = "Problem".id;
COMMIT;
ANALYZE;
SELECT (SELECT count(*) FROM "User") AS users, (SELECT count(*) FROM "Submission") AS submissions, (SELECT count(*) FROM duel_rooms) AS duels, (SELECT count(*) FROM submission_test_results) AS results, pg_size_pretty(pg_database_size(current_database())) AS size;
