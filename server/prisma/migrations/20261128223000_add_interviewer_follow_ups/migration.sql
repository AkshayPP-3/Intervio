ALTER TABLE "Question"
ADD COLUMN "parentQuestionId" TEXT;

CREATE UNIQUE INDEX "Question_parentQuestionId_key"
ON "Question"("parentQuestionId");

ALTER TABLE "Question"
ADD CONSTRAINT "Question_parentQuestionId_fkey"
FOREIGN KEY ("parentQuestionId") REFERENCES "Question"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
