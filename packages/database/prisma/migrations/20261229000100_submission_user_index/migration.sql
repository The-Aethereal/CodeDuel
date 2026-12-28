-- CreateIndex
CREATE INDEX "Submission_user_id_problem_id_status_idx" ON "Submission"("user_id", "problem_id", "status");
