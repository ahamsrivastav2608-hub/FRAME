CREATE TYPE "Role" AS ENUM ('STUDENT', 'REVIEWER', 'SUPER_ADMIN');
CREATE TYPE "SubmissionStatus" AS ENUM ('SUBMITTED', 'UNDER_REVIEW', 'SELECTED', 'REJECTED');
CREATE TYPE "JobType" AS ENUM ('DRIVE_UPLOAD', 'SHEETS_SYNC', 'EMAIL');
CREATE TYPE "JobStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETE', 'FAILED');

CREATE TABLE "User" (
  "id" TEXT NOT NULL, "fullName" TEXT NOT NULL, "email" TEXT NOT NULL, "phone" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL, "consentAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");
CREATE INDEX "User_email_idx" ON "User"("email");
CREATE INDEX "User_phone_idx" ON "User"("phone");

CREATE TABLE "Submission" (
  "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "videoUrl" TEXT NOT NULL, "videoName" TEXT,
  "status" "SubmissionStatus" NOT NULL DEFAULT 'SUBMITTED', "score" INTEGER, "reviewerNote" TEXT,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  "sheetsSyncedAt" TIMESTAMP(3), CONSTRAINT "Submission_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Submission_userId_key" ON "Submission"("userId");
CREATE INDEX "Submission_status_idx" ON "Submission"("status");
CREATE INDEX "Submission_submittedAt_idx" ON "Submission"("submittedAt");
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "Admin" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "email" TEXT NOT NULL, "passwordHash" TEXT NOT NULL,
  "role" "Role" NOT NULL DEFAULT 'REVIEWER', "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Admin_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Admin_email_key" ON "Admin"("email");

CREATE TABLE "EventSettings" (
  "id" TEXT NOT NULL DEFAULT 'main', "eventName" TEXT NOT NULL DEFAULT '[Event Name]',
  "topic" TEXT NOT NULL DEFAULT '[Video topic]', "rules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "deadline" TIMESTAMP(3), "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  "prizes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[], "eligibility" TEXT NOT NULL DEFAULT '[Eligibility]',
  "bannerText" TEXT NOT NULL DEFAULT '[Banner text]', "submissionsOpen" BOOLEAN NOT NULL DEFAULT false,
  "maxFileSizeMb" INTEGER NOT NULL DEFAULT 500, "allowedFormats" TEXT[] NOT NULL DEFAULT ARRAY['mp4','mov']::TEXT[],
  "submissionsPerStudent" INTEGER NOT NULL DEFAULT 1, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EventSettings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ActivityLog" (
  "id" TEXT NOT NULL, "actorId" TEXT NOT NULL, "actorEmail" TEXT NOT NULL, "action" TEXT NOT NULL,
  "entityType" TEXT NOT NULL, "entityId" TEXT NOT NULL, "details" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ActivityLog_createdAt_idx" ON "ActivityLog"("createdAt");
CREATE INDEX "ActivityLog_entityType_entityId_idx" ON "ActivityLog"("entityType", "entityId");

CREATE TABLE "BackgroundJob" (
  "id" TEXT NOT NULL, "type" "JobType" NOT NULL, "status" "JobStatus" NOT NULL DEFAULT 'PENDING',
  "payload" JSONB NOT NULL, "attempts" INTEGER NOT NULL DEFAULT 0, "lastError" TEXT,
  "runAfter" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BackgroundJob_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BackgroundJob_status_runAfter_idx" ON "BackgroundJob"("status", "runAfter");
