-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Status" AS ENUM ('PROCESSING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "Member" (
    "id" TEXT NOT NULL,
    "login" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "digest" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("digest")
);

-- CreateTable
CREATE TABLE "Video" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "requestKey" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "photoId" TEXT NOT NULL,
    "status" "Status" NOT NULL DEFAULT 'PROCESSING',
    "snapshot" JSONB NOT NULL,
    "reason" TEXT,
    "likes" INTEGER,
    "points" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "retries" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Video_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ledger" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Audit" (
    "id" TEXT NOT NULL,
    "videoId" TEXT NOT NULL,
    "decision" "Status" NOT NULL,
    "evidence" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Audit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Member_login_key" ON "Member"("login");

-- CreateIndex
CREATE UNIQUE INDEX "Member_platform_authorId_key" ON "Member"("platform", "authorId");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE INDEX "Video_status_retryAt_idx" ON "Video"("status", "retryAt");

-- CreateIndex
CREATE INDEX "Video_memberId_createdAt_idx" ON "Video"("memberId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Video_memberId_requestKey_key" ON "Video"("memberId", "requestKey");

-- CreateIndex
CREATE UNIQUE INDEX "Ledger_videoId_key" ON "Ledger"("videoId");

-- CreateIndex
CREATE UNIQUE INDEX "Audit_videoId_key" ON "Audit"("videoId");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Video" ADD CONSTRAINT "Video_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ledger" ADD CONSTRAINT "Ledger_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ledger" ADD CONSTRAINT "Ledger_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Audit" ADD CONSTRAINT "Audit_videoId_fkey" FOREIGN KEY ("videoId") REFERENCES "Video"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A rejected submission frees its work ID for a fresh review.
CREATE UNIQUE INDEX "Video_active_photoId" ON "Video" ("photoId") WHERE "status" IN ('PROCESSING', 'APPROVED');
ALTER TABLE "Member" ADD CONSTRAINT "Member_normalized_login" CHECK ("login" = lower("login"));
ALTER TABLE "Member" ADD CONSTRAINT "Member_kuaishou_identity" CHECK ("platform" <> 'kuaishou' OR "authorId" = lower("authorId"));
ALTER TABLE "Ledger" ADD CONSTRAINT "Ledger_positive_amount" CHECK ("amount" > 0);
