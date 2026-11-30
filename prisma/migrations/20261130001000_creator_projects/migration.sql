ALTER TABLE "Member" ADD COLUMN "projectKey" TEXT NOT NULL DEFAULT 'studio';
CREATE INDEX "Member_projectKey_balance_idx" ON "Member" ("projectKey", "balance");
