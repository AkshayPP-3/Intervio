-- CreateEnum
CREATE TYPE "InterviewRoundType" AS ENUM (
    'APTITUDE',
    'TECHNICAL_MCQ',
    'CODING',
    'CORE_TECHNICAL',
    'PROJECTS_RESUME',
    'SYSTEM_DESIGN',
    'SQL_DATABASE',
    'DEBUGGING_CODE_REVIEW',
    'HR_BEHAVIORAL',
    'COMMUNICATION_MANAGERIAL',
    'SPECIALIZED'
);

-- CreateEnum
CREATE TYPE "InterviewRoundStatus" AS ENUM (
    'PENDING',
    'IN_PROGRESS',
    'COMPLETED',
    'SKIPPED'
);

-- AlterTable
ALTER TABLE "Interview"
ADD COLUMN "experienceLevel" TEXT,
ADD COLUMN "interviewStyle" TEXT;

-- AlterTable
ALTER TABLE "Question"
ADD COLUMN "roundId" TEXT;

-- AlterTable
ALTER TABLE "Answer"
ADD COLUMN "codeLanguage" TEXT,
ADD COLUMN "submittedCode" TEXT,
ADD COLUMN "submittedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "InterviewRound" (
    "id" TEXT NOT NULL,
    "interviewId" TEXT NOT NULL,
    "roundType" "InterviewRoundType" NOT NULL,
    "title" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "durationSeconds" INTEGER,
    "status" "InterviewRoundStatus" NOT NULL DEFAULT 'PENDING',
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewRoundEvaluation" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "overallScore" DOUBLE PRECISION,
    "details" JSONB,
    "feedback" TEXT,
    "strengths" TEXT,
    "weaknesses" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewRoundEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InterviewRound_interviewId_order_key"
ON "InterviewRound"("interviewId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewRoundEvaluation_roundId_key"
ON "InterviewRoundEvaluation"("roundId");

-- AddForeignKey
ALTER TABLE "Question"
ADD CONSTRAINT "Question_roundId_fkey"
FOREIGN KEY ("roundId") REFERENCES "InterviewRound"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewRound"
ADD CONSTRAINT "InterviewRound_interviewId_fkey"
FOREIGN KEY ("interviewId") REFERENCES "Interview"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewRoundEvaluation"
ADD CONSTRAINT "InterviewRoundEvaluation_roundId_fkey"
FOREIGN KEY ("roundId") REFERENCES "InterviewRound"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
