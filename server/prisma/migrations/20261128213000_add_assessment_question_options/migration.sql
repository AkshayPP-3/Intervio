ALTER TABLE "Question"
ADD COLUMN "choices" JSONB,
ADD COLUMN "correctOptionIndex" INTEGER;
