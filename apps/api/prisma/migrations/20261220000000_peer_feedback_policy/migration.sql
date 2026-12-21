-- Peer feedback policy per stage (lecturer request: comments-only peer review
-- and course-visible released feedback).
CREATE TYPE "PeerFeedbackMode" AS ENUM ('COMMENTS_ONLY', 'RUBRIC_SCORED');
CREATE TYPE "FeedbackAudience" AS ENUM ('AUTHOR_GROUP', 'OFFERING_MEMBERS');

ALTER TABLE "SubmissionStage"
  ADD COLUMN "peerFeedbackMode" "PeerFeedbackMode" NOT NULL DEFAULT 'COMMENTS_ONLY',
  ADD COLUMN "feedbackAudience" "FeedbackAudience" NOT NULL DEFAULT 'AUTHOR_GROUP';

-- Existing stages were configured with scored rubric reviews; keep their
-- behaviour so recorded evidence stays consistent.
UPDATE "SubmissionStage" SET "peerFeedbackMode" = 'RUBRIC_SCORED';
