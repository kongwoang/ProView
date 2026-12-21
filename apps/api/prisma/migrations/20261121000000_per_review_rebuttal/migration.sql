ALTER TABLE "SubmissionStage" ADD COLUMN "perReviewRebuttal" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "RebuttalReviewResponse" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;
