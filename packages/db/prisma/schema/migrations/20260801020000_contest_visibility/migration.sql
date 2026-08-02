CREATE TYPE "ContestVisibility" AS ENUM ('PUBLIC', 'UNLISTED', 'PRIVATE');

ALTER TABLE "Contest"
ADD COLUMN "visibility" "ContestVisibility" NOT NULL DEFAULT 'PUBLIC';

CREATE INDEX "Contest_visibility_status_createdAt_id_idx"
ON "Contest"("visibility", "status", "createdAt", "id");
