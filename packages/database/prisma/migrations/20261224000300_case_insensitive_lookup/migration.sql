-- Sign-in, sign-up and profile pages look users up without regard to case. Not unique: older accounts
-- may differ only in case, and sign-up already takes a lock per lowercased name and address.
CREATE INDEX "User_lower_email_idx" ON "User" (lower("email"));
CREATE INDEX "User_lower_username_idx" ON "User" (lower("username"));
