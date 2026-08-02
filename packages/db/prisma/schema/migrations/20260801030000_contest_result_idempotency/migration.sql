ALTER TABLE "ContestResultSnapshot"
ADD COLUMN "idempotencyKey" TEXT;

CREATE UNIQUE INDEX "ContestResultSnapshot_idempotencyKey_key"
ON "ContestResultSnapshot"("idempotencyKey");
