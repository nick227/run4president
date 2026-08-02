-- Broaden contests from campaign-only offices to categorized contests with
-- optional local text options. Existing office contests are categorized as
-- Politics before the category foreign key becomes required.
ALTER TABLE "Contest" ADD COLUMN "categoryTopicId" TEXT;

INSERT INTO "Topic" ("id", "slug", "name", "description", "createdAt", "updatedAt")
VALUES
  ('contest-categories', 'contest-categories', 'Election categories', 'Top-level discovery taxonomy for elections and preference contests.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('contest-category-politics', 'elections-politics', 'Politics & Government', 'Public leadership, representation, policy, and civic offices.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("slug") DO NOTHING;

UPDATE "Topic"
SET "parentId" = (SELECT "id" FROM "Topic" WHERE "slug" = 'contest-categories')
WHERE "slug" = 'elections-politics';

UPDATE "Contest"
SET "categoryTopicId" = (SELECT "id" FROM "Topic" WHERE "slug" = 'elections-politics')
WHERE "categoryTopicId" IS NULL;

ALTER TABLE "Contest" ALTER COLUMN "categoryTopicId" SET NOT NULL;
ALTER TABLE "Contest" ALTER COLUMN "officeId" DROP NOT NULL;
ALTER TABLE "ContestOption" ALTER COLUMN "campaignId" DROP NOT NULL;

CREATE INDEX "Contest_categoryTopicId_status_createdAt_idx"
ON "Contest"("categoryTopicId", "status", "createdAt");

ALTER TABLE "Contest"
ADD CONSTRAINT "Contest_categoryTopicId_fkey"
FOREIGN KEY ("categoryTopicId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
