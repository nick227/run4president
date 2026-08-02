-- CreateEnum
CREATE TYPE "ContestKind" AS ENUM ('OFFICE_ELECTION', 'PREFERENCE', 'AWARD', 'RANKING');

-- CreateEnum
CREATE TYPE "ContestStatus" AS ENUM ('DRAFT', 'NOMINATIONS_SCHEDULED', 'NOMINATIONS_OPEN', 'QUALIFICATION', 'VOTING_SCHEDULED', 'OPEN', 'UNDER_REVIEW', 'FINALIZED', 'CERTIFIED', 'CANCELED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ContestOrigin" AS ENUM ('PLATFORM', 'COMMUNITY_CREATED', 'VERIFIED_ORGANIZATION');

-- CreateEnum
CREATE TYPE "ContestElectorateType" AS ENUM ('ALL_LOGGED_IN_USERS', 'PARTY_MEMBERS');

-- CreateEnum
CREATE TYPE "ContestBallotMethod" AS ENUM ('SINGLE_CHOICE', 'APPROVAL', 'RANKED');

-- CreateEnum
CREATE TYPE "ContestOptionType" AS ENUM ('CAMPAIGN', 'CATALOG_ITEM', 'LOCAL_ENTRY');

-- CreateEnum
CREATE TYPE "ContestOptionSource" AS ENUM ('CREATOR', 'SELF_NOMINATION', 'THIRD_PARTY');

-- CreateEnum
CREATE TYPE "ContestAdmissionStatus" AS ENUM ('PROPOSED', 'ELIGIBLE', 'REJECTED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "ContestConsentStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'ACCEPTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "ContestBallotStatus" AS ENUM ('CAST', 'QUARANTINED', 'REJECTED', 'VOIDED');

-- CreateEnum
CREATE TYPE "ContestResultOutcome" AS ENUM ('WINNER', 'FINALIST', 'NOT_SELECTED', 'TIED', 'EXCLUDED');

-- CreateEnum
CREATE TYPE "OfficeScopeType" AS ENUM ('PLATFORM', 'PARTY', 'COUNTRY', 'REGION', 'COMMUNITY', 'ORGANIZATION', 'OTHER');

-- CreateEnum
CREATE TYPE "OfficeTermStatus" AS ENUM ('SCHEDULED', 'ACTIVE', 'COMPLETED', 'VACANT', 'REVOKED');

-- AlterEnum
ALTER TYPE "DraftContext" ADD VALUE 'ELECTION_CREATION';

-- CreateTable
CREATE TABLE "ElectionOffice" (
    "id" TEXT NOT NULL,
    "creatorUserId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "scopeType" "OfficeScopeType" NOT NULL,
    "scopeRefId" TEXT,
    "countryCode" TEXT,
    "seatCount" INTEGER NOT NULL DEFAULT 1,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ElectionOffice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contest" (
    "id" TEXT NOT NULL,
    "creatorUserId" TEXT NOT NULL,
    "officeId" TEXT NOT NULL,
    "electoratePartyId" TEXT,
    "certifierUserId" TEXT,
    "kind" "ContestKind" NOT NULL DEFAULT 'OFFICE_ELECTION',
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "origin" "ContestOrigin" NOT NULL DEFAULT 'COMMUNITY_CREATED',
    "status" "ContestStatus" NOT NULL DEFAULT 'DRAFT',
    "electorateType" "ContestElectorateType" NOT NULL,
    "membershipCutoffAt" TIMESTAMP(3),
    "ballotMethod" "ContestBallotMethod" NOT NULL DEFAULT 'SINGLE_CHOICE',
    "maxSelections" INTEGER NOT NULL DEFAULT 1,
    "selfNominationEnabled" BOOLEAN NOT NULL DEFAULT false,
    "quorum" INTEGER NOT NULL DEFAULT 1,
    "nominationStartAt" TIMESTAMP(3) NOT NULL,
    "nominationEndAt" TIMESTAMP(3) NOT NULL,
    "votingStartAt" TIMESTAMP(3) NOT NULL,
    "votingEndAt" TIMESTAMP(3) NOT NULL,
    "reviewEndsAt" TIMESTAMP(3) NOT NULL,
    "termStartsAt" TIMESTAMP(3),
    "termEndsAt" TIMESTAMP(3),
    "resultState" "ResultState" NOT NULL DEFAULT 'DELAYED_PROVISIONAL',
    "methodologyVersion" TEXT NOT NULL DEFAULT 'contest-v1',
    "policyVersion" TEXT NOT NULL DEFAULT 'contest-v1',
    "assuranceTier" "AssuranceTier" NOT NULL DEFAULT 'ELEVATED',
    "policySnapshotJson" JSONB,
    "version" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" TIMESTAMP(3),
    "canceledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Contest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContestOption" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "source" "ContestOptionSource" NOT NULL,
    "optionType" "ContestOptionType" NOT NULL DEFAULT 'CAMPAIGN',
    "admissionStatus" "ContestAdmissionStatus" NOT NULL DEFAULT 'PROPOSED',
    "consentStatus" "ContestConsentStatus" NOT NULL DEFAULT 'PENDING',
    "label" TEXT NOT NULL,
    "description" TEXT,
    "sourceSnapshotJson" JSONB NOT NULL,
    "ballotOrder" INTEGER,
    "eligibilityPolicyVersion" TEXT NOT NULL DEFAULT 'contest-v1',
    "consentedAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "rejectedAt" TIMESTAMP(3),
    "withdrawnAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContestOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContestElector" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eligible" BOOLEAN NOT NULL,
    "source" TEXT NOT NULL,
    "eligibilitySnapshotJson" JSONB NOT NULL,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContestElector_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContestBallot" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "voterId" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "status" "ContestBallotStatus" NOT NULL DEFAULT 'CAST',
    "assuranceTier" "AssuranceTier" NOT NULL,
    "policyVersion" TEXT NOT NULL,
    "eligibilitySnapshotJson" JSONB NOT NULL,
    "riskDecisionJson" JSONB,
    "policySnapshotJson" JSONB NOT NULL,
    "castAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContestBallot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContestSelection" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "ballotId" TEXT NOT NULL,
    "contestOptionId" TEXT NOT NULL,
    "rank" INTEGER,

    CONSTRAINT "ContestSelection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContestResultSnapshot" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "resultState" "ResultState" NOT NULL,
    "methodologyVersion" TEXT NOT NULL,
    "eligibleVoterCount" INTEGER,
    "ballotsCast" INTEGER NOT NULL,
    "validBallots" INTEGER NOT NULL,
    "invalidBallots" INTEGER NOT NULL,
    "quorumMet" BOOLEAN NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finalizedAt" TIMESTAMP(3),
    "finalizedByUserId" TEXT,
    "supersedesId" TEXT,
    "adjustmentReason" TEXT,

    CONSTRAINT "ContestResultSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContestResultRow" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "contestOptionId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "voteCount" INTEGER NOT NULL,
    "outcome" "ContestResultOutcome" NOT NULL,

    CONSTRAINT "ContestResultRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OfficeTerm" (
    "id" TEXT NOT NULL,
    "officeId" TEXT NOT NULL,
    "sourceContestId" TEXT NOT NULL,
    "contestOptionId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "resultSnapshotId" TEXT NOT NULL,
    "campaignSnapshotJson" JSONB NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "status" "OfficeTermStatus" NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OfficeTerm_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ElectionOffice_slug_key" ON "ElectionOffice"("slug");

-- CreateIndex
CREATE INDEX "ElectionOffice_scopeType_archivedAt_idx" ON "ElectionOffice"("scopeType", "archivedAt");

-- CreateIndex
CREATE INDEX "ElectionOffice_creatorUserId_idx" ON "ElectionOffice"("creatorUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Contest_slug_key" ON "Contest"("slug");

-- CreateIndex
CREATE INDEX "Contest_status_votingStartAt_idx" ON "Contest"("status", "votingStartAt");

-- CreateIndex
CREATE INDEX "Contest_creatorUserId_createdAt_idx" ON "Contest"("creatorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "Contest_electoratePartyId_status_idx" ON "Contest"("electoratePartyId", "status");

-- CreateIndex
CREATE INDEX "Contest_officeId_createdAt_idx" ON "Contest"("officeId", "createdAt");

-- CreateIndex
CREATE INDEX "ContestOption_contestId_admissionStatus_ballotOrder_idx" ON "ContestOption"("contestId", "admissionStatus", "ballotOrder");

-- CreateIndex
CREATE INDEX "ContestOption_campaignId_admissionStatus_idx" ON "ContestOption"("campaignId", "admissionStatus");

-- CreateIndex
CREATE UNIQUE INDEX "ContestOption_contestId_campaignId_key" ON "ContestOption"("contestId", "campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "ContestOption_id_contestId_key" ON "ContestOption"("id", "contestId");

-- CreateIndex
CREATE UNIQUE INDEX "ContestElector_contestId_userId_key" ON "ContestElector"("contestId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "ContestBallot_requestId_key" ON "ContestBallot"("requestId");

-- CreateIndex
CREATE INDEX "ContestBallot_contestId_status_castAt_idx" ON "ContestBallot"("contestId", "status", "castAt");

-- CreateIndex
CREATE UNIQUE INDEX "ContestBallot_contestId_voterId_key" ON "ContestBallot"("contestId", "voterId");

-- CreateIndex
CREATE UNIQUE INDEX "ContestBallot_id_contestId_key" ON "ContestBallot"("id", "contestId");

-- CreateIndex
CREATE INDEX "ContestSelection_contestOptionId_idx" ON "ContestSelection"("contestOptionId");

-- CreateIndex
CREATE UNIQUE INDEX "ContestSelection_ballotId_contestOptionId_key" ON "ContestSelection"("ballotId", "contestOptionId");

-- CreateIndex
CREATE INDEX "ContestResultSnapshot_contestId_generatedAt_idx" ON "ContestResultSnapshot"("contestId", "generatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ContestResultSnapshot_id_contestId_key" ON "ContestResultSnapshot"("id", "contestId");

-- CreateIndex
CREATE INDEX "ContestResultRow_contestId_rank_idx" ON "ContestResultRow"("contestId", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "ContestResultRow_snapshotId_contestOptionId_key" ON "ContestResultRow"("snapshotId", "contestOptionId");

-- CreateIndex
CREATE UNIQUE INDEX "OfficeTerm_sourceContestId_key" ON "OfficeTerm"("sourceContestId");

-- CreateIndex
CREATE UNIQUE INDEX "OfficeTerm_resultSnapshotId_key" ON "OfficeTerm"("resultSnapshotId");

-- CreateIndex
CREATE INDEX "OfficeTerm_officeId_status_startsAt_idx" ON "OfficeTerm"("officeId", "status", "startsAt");

-- CreateIndex
CREATE INDEX "OfficeTerm_campaignId_status_idx" ON "OfficeTerm"("campaignId", "status");

-- AddForeignKey
ALTER TABLE "ElectionOffice" ADD CONSTRAINT "ElectionOffice_creatorUserId_fkey" FOREIGN KEY ("creatorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contest" ADD CONSTRAINT "Contest_creatorUserId_fkey" FOREIGN KEY ("creatorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contest" ADD CONSTRAINT "Contest_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "ElectionOffice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contest" ADD CONSTRAINT "Contest_electoratePartyId_fkey" FOREIGN KEY ("electoratePartyId") REFERENCES "Party"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contest" ADD CONSTRAINT "Contest_certifierUserId_fkey" FOREIGN KEY ("certifierUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestOption" ADD CONSTRAINT "ContestOption_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestOption" ADD CONSTRAINT "ContestOption_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestElector" ADD CONSTRAINT "ContestElector_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestElector" ADD CONSTRAINT "ContestElector_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestBallot" ADD CONSTRAINT "ContestBallot_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestBallot" ADD CONSTRAINT "ContestBallot_voterId_fkey" FOREIGN KEY ("voterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestSelection" ADD CONSTRAINT "ContestSelection_ballotId_contestId_fkey" FOREIGN KEY ("ballotId", "contestId") REFERENCES "ContestBallot"("id", "contestId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestSelection" ADD CONSTRAINT "ContestSelection_contestOptionId_contestId_fkey" FOREIGN KEY ("contestOptionId", "contestId") REFERENCES "ContestOption"("id", "contestId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestResultSnapshot" ADD CONSTRAINT "ContestResultSnapshot_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestResultSnapshot" ADD CONSTRAINT "ContestResultSnapshot_finalizedByUserId_fkey" FOREIGN KEY ("finalizedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestResultSnapshot" ADD CONSTRAINT "ContestResultSnapshot_supersedesId_fkey" FOREIGN KEY ("supersedesId") REFERENCES "ContestResultSnapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestResultRow" ADD CONSTRAINT "ContestResultRow_snapshotId_contestId_fkey" FOREIGN KEY ("snapshotId", "contestId") REFERENCES "ContestResultSnapshot"("id", "contestId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContestResultRow" ADD CONSTRAINT "ContestResultRow_contestOptionId_contestId_fkey" FOREIGN KEY ("contestOptionId", "contestId") REFERENCES "ContestOption"("id", "contestId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficeTerm" ADD CONSTRAINT "OfficeTerm_officeId_fkey" FOREIGN KEY ("officeId") REFERENCES "ElectionOffice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficeTerm" ADD CONSTRAINT "OfficeTerm_sourceContestId_fkey" FOREIGN KEY ("sourceContestId") REFERENCES "Contest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficeTerm" ADD CONSTRAINT "OfficeTerm_contestOptionId_fkey" FOREIGN KEY ("contestOptionId") REFERENCES "ContestOption"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficeTerm" ADD CONSTRAINT "OfficeTerm_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OfficeTerm" ADD CONSTRAINT "OfficeTerm_resultSnapshotId_fkey" FOREIGN KEY ("resultSnapshotId") REFERENCES "ContestResultSnapshot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
