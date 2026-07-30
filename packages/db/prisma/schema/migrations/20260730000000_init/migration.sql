-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'ACTIVE', 'SUSPENDED_OWNER', 'SUSPENDED_PLATFORM', 'WITHDRAWN', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('NONE', 'PENDING', 'VERIFIED');

-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('IMAGE', 'AUDIO', 'VIDEO', 'FILE');

-- CreateEnum
CREATE TYPE "MediaStatus" AS ENUM ('UPLOADING', 'PROCESSING', 'READY', 'FAILED', 'REMOVED');

-- CreateEnum
CREATE TYPE "ModerationState" AS ENUM ('CLEAN', 'FLAGGED', 'UNDER_REVIEW', 'REMOVED');

-- CreateEnum
CREATE TYPE "PostAuthorType" AS ENUM ('CAMPAIGN', 'SYSTEM');

-- CreateEnum
CREATE TYPE "PostFormat" AS ENUM ('SHORT', 'STORY', 'PAGE');

-- CreateEnum
CREATE TYPE "Visibility" AS ENUM ('PUBLIC', 'AUTHENTICATED', 'PARTY_MEMBERS', 'CONVERSATION_PARTICIPANTS', 'MODERATORS', 'ADMINISTRATORS', 'SYSTEM_ONLY');

-- CreateEnum
CREATE TYPE "DebateFormat" AS ENUM ('ONE_ON_ONE', 'GROUP');

-- CreateEnum
CREATE TYPE "ChallengeStatus" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED', 'DECLINED', 'COUNTERED', 'EXPIRED', 'WITHDRAWN', 'CONVERTED');

-- CreateEnum
CREATE TYPE "InviteeStatus" AS ENUM ('INVITED', 'ACCEPTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "DebateStatus" AS ENUM ('SCHEDULED', 'LIVE', 'INTERRUPTED', 'COMPLETED', 'ARCHIVED', 'CANCELED');

-- CreateEnum
CREATE TYPE "ParticipantStatus" AS ENUM ('INVITED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'REMOVED', 'REPLACEMENT_PENDING', 'CONFIRMED');

-- CreateEnum
CREATE TYPE "EndorserType" AS ENUM ('USER', 'PARTY', 'ORGANIZATION');

-- CreateEnum
CREATE TYPE "IdentityAssuranceStatus" AS ENUM ('UNVERIFIED', 'PENDING_REVIEW', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "AssuranceMethod" AS ENUM ('EMAIL', 'PHONE', 'DOCUMENT', 'MANUAL_REVIEW');

-- CreateEnum
CREATE TYPE "AssuranceTier" AS ENUM ('LOW', 'STANDARD', 'ELEVATED', 'HIGH');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('MEMBER', 'MODERATOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "ChannelType" AS ENUM ('CONVERSATION', 'DEBATE');

-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('SENT', 'DELIVERED', 'REMOVED');

-- CreateEnum
CREATE TYPE "ParticipantRequestState" AS ENUM ('INVITER', 'INVITED', 'ACCEPTED', 'DECLINED', 'BLOCKED', 'LEFT', 'REMOVED');

-- CreateEnum
CREATE TYPE "ReportReasonCategory" AS ENUM ('SPAM', 'HARASSMENT', 'MISINFORMATION', 'HATE_SPEECH', 'IMPERSONATION', 'VIOLENCE', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "ModerationCaseStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'ACTION_TAKEN', 'DISMISSED', 'APPEALED', 'APPEAL_RESOLVED');

-- CreateEnum
CREATE TYPE "ModerationPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "ModerationActionType" AS ENUM ('WARN', 'HIDE_CONTENT', 'REMOVE_CONTENT', 'SUSPEND_CAMPAIGN', 'SUSPEND_USER', 'MUTE_PARTICIPANT', 'REMOVE_PARTICIPANT', 'LOCK_COMMENTARY', 'TERMINATE_EVENT', 'OVERRIDE_APPEAL');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('NEW_FOLLOW', 'NEW_COMMENT', 'NEW_RESPONSE', 'MENTION', 'VOTE_RECEIVED', 'POLL_INVITE', 'DEBATE_CHALLENGE', 'DEBATE_STARTING', 'PARTY_UPDATE', 'MODERATION_NOTICE', 'MESSAGE_RECEIVED', 'SYSTEM');

-- CreateEnum
CREATE TYPE "PartyStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "PartyMembershipRole" AS ENUM ('MEMBER', 'MODERATOR', 'LEADER');

-- CreateEnum
CREATE TYPE "PartyMembershipStatus" AS ENUM ('ACTIVE', 'LEFT', 'REMOVED');

-- CreateEnum
CREATE TYPE "DraftContext" AS ENUM ('ONBOARDING', 'POST_COMPOSER', 'POLL_CREATION', 'PARTY_CREATION', 'DEBATE_SCHEDULING', 'REPORT', 'CAPTURE');

-- CreateEnum
CREATE TYPE "AuditActorType" AS ENUM ('USER', 'SYSTEM', 'ADMIN');

-- CreateEnum
CREATE TYPE "PollOwnerType" AS ENUM ('PLATFORM', 'CAMPAIGN', 'PARTY');

-- CreateEnum
CREATE TYPE "PollAudience" AS ENUM ('PUBLIC', 'AUTHENTICATED', 'PARTY_MEMBERS', 'INVITE_ONLY');

-- CreateEnum
CREATE TYPE "PollIdentityDisclosure" AS ENUM ('PUBLIC', 'PRIVATE_TO_PLATFORM', 'PSEUDONYMOUS');

-- CreateEnum
CREATE TYPE "ResultVisibility" AS ENUM ('LIVE', 'ON_CLOSE', 'MANUAL');

-- CreateEnum
CREATE TYPE "PollStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'ACTIVE', 'CLOSED', 'ARCHIVED', 'CANCELED');

-- CreateEnum
CREATE TYPE "PollResponseStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "AnswerType" AS ENUM ('SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'YES_NO', 'SCALE', 'RATING', 'RANKING', 'SHORT_TEXT', 'LONG_TEXT', 'NUMERIC', 'CANDIDATE_PICKER', 'PARTY_PICKER', 'TOPIC_PICKER');

-- CreateEnum
CREATE TYPE "QuestionStatus" AS ENUM ('DRAFT', 'EDITORIAL_REVIEW', 'ACTIVE', 'REVISED', 'DEPRECATED', 'RESTRICTED');

-- CreateEnum
CREATE TYPE "RiverCreatorType" AS ENUM ('CAMPAIGN', 'SYSTEM');

-- CreateEnum
CREATE TYPE "CommentSubjectType" AS ENUM ('POST', 'CAMPAIGN', 'POLL', 'PARTY', 'MEDIA', 'DEBATE_ARCHIVE');

-- CreateEnum
CREATE TYPE "CommentStatus" AS ENUM ('VISIBLE', 'HIDDEN', 'REMOVED');

-- CreateEnum
CREATE TYPE "FollowTargetType" AS ENUM ('CAMPAIGN', 'PARTY', 'TOPIC', 'POLL', 'DEBATE');

-- CreateEnum
CREATE TYPE "VoteDecision" AS ENUM ('ACCEPTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ElectionKind" AS ENUM ('PRESIDENTIAL_RANKING', 'PARTY_LEADERSHIP');

-- CreateEnum
CREATE TYPE "ElectionStatus" AS ENUM ('SCHEDULED', 'OPEN', 'CLOSED', 'CERTIFIED', 'CANCELED');

-- CreateEnum
CREATE TYPE "RankingWindow" AS ENUM ('DAY', 'MONTH', 'YEAR', 'ALL_TIME');

-- CreateEnum
CREATE TYPE "ResultState" AS ENUM ('LIVE_PROVISIONAL', 'DELAYED_PROVISIONAL', 'UNDER_REVIEW', 'ADJUSTED', 'CERTIFIED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ElectionCandidateEligibility" AS ENUM ('PENDING', 'ELIGIBLE', 'INELIGIBLE', 'WITHDRAWN');

-- CreateTable
CREATE TABLE "Campaign" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "publicName" TEXT NOT NULL,
    "portraitMediaId" TEXT,
    "introVideoMediaId" TEXT,
    "location" TEXT,
    "statement" TEXT,
    "slogan" TEXT,
    "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'NONE',
    "currentPartyId" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "launchedAt" TIMESTAMP(3),
    "suspendedAt" TIMESTAMP(3),
    "withdrawnAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Position" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "statement" TEXT NOT NULL,
    "evidenceUrlsJson" JSONB,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "supersededAt" TIMESTAMP(3),

    CONSTRAINT "Position_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Topic" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "parentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Topic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Media" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "kind" "MediaKind" NOT NULL,
    "status" "MediaStatus" NOT NULL DEFAULT 'UPLOADING',
    "originalFilename" TEXT,
    "contentType" TEXT,
    "sizeBytes" INTEGER,
    "failureReason" TEXT,
    "url" TEXT,
    "thumbnailUrl" TEXT,
    "durationSeconds" INTEGER,
    "width" INTEGER,
    "height" INTEGER,
    "captionsUrl" TEXT,
    "transcriptUrl" TEXT,
    "moderationState" "ModerationState" NOT NULL DEFAULT 'CLEAN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MediaObject" (
    "id" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "contentBytes" BYTEA NOT NULL,
    "checksumSha256" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaObject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Post" (
    "id" TEXT NOT NULL,
    "authorType" "PostAuthorType" NOT NULL,
    "campaignId" TEXT,
    "format" "PostFormat" NOT NULL DEFAULT 'SHORT',
    "title" TEXT,
    "slug" TEXT,
    "body" TEXT,
    "thumbnailMediaId" TEXT,
    "visibility" "Visibility" NOT NULL DEFAULT 'PUBLIC',
    "version" INTEGER NOT NULL DEFAULT 1,
    "editedAt" TIMESTAMP(3),
    "moderationState" "ModerationState" NOT NULL DEFAULT 'CLEAN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Post_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostMedia" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PostMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PostTopic" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,

    CONSTRAINT "PostTopic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateChallenge" (
    "id" TEXT NOT NULL,
    "initiatorCampaignId" TEXT NOT NULL,
    "topicId" TEXT,
    "format" "DebateFormat" NOT NULL DEFAULT 'ONE_ON_ONE',
    "requestId" TEXT,
    "proposedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "status" "ChallengeStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DebateChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateChallengeInvitee" (
    "id" TEXT NOT NULL,
    "challengeId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "status" "InviteeStatus" NOT NULL DEFAULT 'INVITED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DebateChallengeInvitee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Debate" (
    "id" TEXT NOT NULL,
    "challengeId" TEXT,
    "topicId" TEXT,
    "channelId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "thumbnailMediaId" TEXT,
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "format" "DebateFormat" NOT NULL DEFAULT 'ONE_ON_ONE',
    "minParticipants" INTEGER NOT NULL DEFAULT 2,
    "maxParticipants" INTEGER NOT NULL DEFAULT 2,
    "startAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "lockAt" TIMESTAMP(3),
    "currentRound" INTEGER NOT NULL DEFAULT 1,
    "roundEndsAt" TIMESTAMP(3),
    "activeSpeakerId" TEXT,
    "reactionCountsJson" JSONB,
    "status" "DebateStatus" NOT NULL DEFAULT 'SCHEDULED',
    "visibility" "Visibility" NOT NULL DEFAULT 'PUBLIC',
    "moderationState" "ModerationState" NOT NULL DEFAULT 'CLEAN',
    "rulesJson" JSONB,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Debate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateParticipant" (
    "id" TEXT NOT NULL,
    "debateId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "status" "ParticipantStatus" NOT NULL DEFAULT 'INVITED',
    "isMuted" BOOLEAN NOT NULL DEFAULT false,
    "joinedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DebateParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateAudienceVote" (
    "id" TEXT NOT NULL,
    "debateId" TEXT NOT NULL,
    "voterId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebateAudienceVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Organization" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "isApproved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Endorsement" (
    "id" TEXT NOT NULL,
    "endorserType" "EndorserType" NOT NULL,
    "endorserUserId" TEXT,
    "endorserPartyId" TEXT,
    "endorserOrganizationId" TEXT,
    "campaignId" TEXT NOT NULL,
    "requestId" TEXT,
    "statement" TEXT,
    "visibility" "Visibility" NOT NULL DEFAULT 'PUBLIC',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "Endorsement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'MEMBER',
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "suspendedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "deviceMetadataJson" JSONB,
    "revokedAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3),
    "rotatedFromId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IdentityAssurance" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "IdentityAssuranceStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "method" "AssuranceMethod",
    "riskScoreJson" JSONB,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "verifiedAt" TIMESTAMP(3),
    "policyVersion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IdentityAssurance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessageChannel" (
    "id" TEXT NOT NULL,
    "type" "ChannelType" NOT NULL,
    "nextSequence" BIGINT NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessageChannel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "isGroup" BOOLEAN NOT NULL DEFAULT false,
    "directKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConversationParticipant" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestState" "ParticipantRequestState" NOT NULL DEFAULT 'INVITED',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),
    "lastReadSequence" BIGINT NOT NULL DEFAULT 0,
    "unreadCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConversationParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "sequence" BIGINT NOT NULL,
    "senderId" TEXT NOT NULL,
    "clientId" TEXT,
    "body" TEXT NOT NULL,
    "attachmentMediaId" TEXT,
    "status" "MessageStatus" NOT NULL DEFAULT 'SENT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "reasonCategory" "ReportReasonCategory" NOT NULL,
    "details" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "caseId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationCase" (
    "id" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "status" "ModerationCaseStatus" NOT NULL DEFAULT 'OPEN',
    "assignedToId" TEXT,
    "priority" "ModerationPriority" NOT NULL DEFAULT 'NORMAL',
    "ruleCode" TEXT,
    "policyVersion" TEXT,
    "resolutionNotes" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ModerationCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationAction" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "actionType" "ModerationActionType" NOT NULL,
    "requestId" TEXT,
    "reasonCode" TEXT,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModerationAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "NotificationType" NOT NULL,
    "dedupeKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "href" TEXT,
    "actorDisplayName" TEXT,
    "actorId" TEXT,
    "subjectType" TEXT,
    "subjectId" TEXT,
    "groupKey" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "payloadJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Party" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "platformStatement" TEXT,
    "leaderCampaignId" TEXT,
    "status" "PartyStatus" NOT NULL DEFAULT 'ACTIVE',
    "governanceJson" JSONB,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Party_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartyMembership" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "PartyMembershipRole" NOT NULL DEFAULT 'MEMBER',
    "status" "PartyMembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PartyMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PartyAffiliationHistory" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PartyAffiliationHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Draft" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "context" "DraftContext" NOT NULL,
    "revisionId" TEXT NOT NULL,
    "stateJson" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Draft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "actorType" "AuditActorType" NOT NULL DEFAULT 'USER',
    "action" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "reasonCode" TEXT,
    "policyVersion" TEXT,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DomainEventOutbox" (
    "id" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "eventVersion" INTEGER NOT NULL DEFAULT 1,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "entityVersion" INTEGER NOT NULL,
    "policyVersion" TEXT,
    "correlationId" TEXT NOT NULL,
    "causationId" TEXT,
    "payloadJson" JSONB NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DomainEventOutbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DomainEventDelivery" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "consumer" TEXT NOT NULL,
    "processedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,

    CONSTRAINT "DomainEventDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Poll" (
    "id" TEXT NOT NULL,
    "slug" TEXT,
    "ownerType" "PollOwnerType" NOT NULL,
    "ownerCampaignId" TEXT,
    "ownerPartyId" TEXT,
    "debateId" TEXT,
    "purpose" TEXT,
    "description" TEXT,
    "thumbnailMediaId" TEXT,
    "audience" "PollAudience" NOT NULL DEFAULT 'PUBLIC',
    "visibility" "Visibility" NOT NULL DEFAULT 'PUBLIC',
    "identityDisclosure" "PollIdentityDisclosure" NOT NULL DEFAULT 'PRIVATE_TO_PLATFORM',
    "startAt" TIMESTAMP(3),
    "endAt" TIMESTAMP(3),
    "allowPartialCompletion" BOOLEAN NOT NULL DEFAULT true,
    "allowRevision" BOOLEAN NOT NULL DEFAULT false,
    "resultVisibility" "ResultVisibility" NOT NULL DEFAULT 'ON_CLOSE',
    "resultVisibleAt" TIMESTAMP(3),
    "methodologyVersion" TEXT NOT NULL DEFAULT 'v1',
    "status" "PollStatus" NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "riverVersion" INTEGER NOT NULL DEFAULT 0,
    "moderationState" "ModerationState" NOT NULL DEFAULT 'CLEAN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Poll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PollQuestion" (
    "id" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "questionVersionId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "configJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PollQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PollResponse" (
    "id" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "respondentId" TEXT NOT NULL,
    "requestId" TEXT,
    "assuranceTier" "AssuranceTier",
    "policyVersion" TEXT,
    "status" "PollResponseStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PollResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PollAnswer" (
    "id" TEXT NOT NULL,
    "pollResponseId" TEXT NOT NULL,
    "pollQuestionId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "valueJson" JSONB NOT NULL,
    "supersedesId" TEXT,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "requestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PollAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Question" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "wording" TEXT NOT NULL,
    "answerType" "AnswerType" NOT NULL,
    "optionsJson" JSONB,
    "topicId" TEXT,
    "framingNotes" TEXT,
    "readingLevel" TEXT,
    "audience" TEXT,
    "source" TEXT,
    "status" "QuestionStatus" NOT NULL DEFAULT 'DRAFT',
    "locale" TEXT NOT NULL DEFAULT 'en',
    "previousVersionId" TEXT,
    "usageCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Question_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RiverItem" (
    "id" TEXT NOT NULL,
    "sourceEntityType" TEXT NOT NULL,
    "sourceEntityId" TEXT NOT NULL,
    "sourceEntityVersion" INTEGER NOT NULL,
    "creatorType" "RiverCreatorType" NOT NULL,
    "creatorCampaignId" TEXT,
    "partyId" TEXT,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "visibility" "Visibility" NOT NULL DEFAULT 'PUBLIC',
    "scoreInputsJson" JSONB,
    "resolvedScore" DOUBLE PRECISION,
    "renderKind" TEXT NOT NULL,
    "renderPayloadJson" JSONB NOT NULL,
    "moderationState" "ModerationState" NOT NULL DEFAULT 'CLEAN',
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,
    "dedupeKey" TEXT NOT NULL,
    "producingEventId" TEXT NOT NULL,
    "projectionVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RiverItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RiverItemTopic" (
    "id" TEXT NOT NULL,
    "riverItemId" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,

    CONSTRAINT "RiverItemTopic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Comment" (
    "id" TEXT NOT NULL,
    "subjectType" "CommentSubjectType" NOT NULL,
    "subjectId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "parentId" TEXT,
    "body" TEXT NOT NULL,
    "status" "CommentStatus" NOT NULL DEFAULT 'VISIBLE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Comment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Response" (
    "id" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Response_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Follow" (
    "id" TEXT NOT NULL,
    "followerId" TEXT NOT NULL,
    "targetType" "FollowTargetType" NOT NULL,
    "targetId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Follow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CandidateVote" (
    "id" TEXT NOT NULL,
    "voterId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "requestId" TEXT,
    "decision" "VoteDecision" NOT NULL,
    "rejectionReason" TEXT,
    "assuranceTier" "AssuranceTier" NOT NULL,
    "riskDecisionJson" JSONB,
    "policyVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CandidateVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Election" (
    "id" TEXT NOT NULL,
    "kind" "ElectionKind" NOT NULL,
    "partyId" TEXT,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "windowEnd" TIMESTAMP(3) NOT NULL,
    "status" "ElectionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "resultState" "ResultState" NOT NULL DEFAULT 'LIVE_PROVISIONAL',
    "rulesJson" JSONB,
    "methodologyVersion" TEXT NOT NULL DEFAULT 'v1',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Election_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ElectionCandidate" (
    "id" TEXT NOT NULL,
    "electionId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "eligibilityStatus" "ElectionCandidateEligibility" NOT NULL DEFAULT 'PENDING',
    "ballotOrder" INTEGER,
    "partyMembershipSnapshotJson" JSONB,
    "candidacyStatement" TEXT,
    "acceptedAt" TIMESTAMP(3),
    "removedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ElectionCandidate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ElectionBallot" (
    "id" TEXT NOT NULL,
    "electionId" TEXT NOT NULL,
    "voterId" TEXT NOT NULL,
    "assuranceTier" "AssuranceTier" NOT NULL,
    "policyVersion" TEXT NOT NULL,
    "eligibilitySnapshotJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ElectionBallot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ElectionVote" (
    "id" TEXT NOT NULL,
    "ballotId" TEXT NOT NULL,
    "electionCandidateId" TEXT NOT NULL,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ElectionVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RankingSnapshot" (
    "id" TEXT NOT NULL,
    "windowType" "RankingWindow" NOT NULL,
    "periodKey" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "voteCount" INTEGER NOT NULL,
    "resultState" "ResultState" NOT NULL DEFAULT 'LIVE_PROVISIONAL',
    "methodologyVersion" TEXT NOT NULL,
    "finalizedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RankingSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_ownerId_key" ON "Campaign"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Campaign_handle_key" ON "Campaign"("handle");

-- CreateIndex
CREATE INDEX "Campaign_status_idx" ON "Campaign"("status");

-- CreateIndex
CREATE INDEX "Campaign_currentPartyId_idx" ON "Campaign"("currentPartyId");

-- CreateIndex
CREATE INDEX "Position_campaignId_topicId_isCurrent_idx" ON "Position"("campaignId", "topicId", "isCurrent");

-- CreateIndex
CREATE UNIQUE INDEX "Position_campaignId_topicId_version_key" ON "Position"("campaignId", "topicId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "Topic_slug_key" ON "Topic"("slug");

-- CreateIndex
CREATE INDEX "Topic_parentId_idx" ON "Topic"("parentId");

-- CreateIndex
CREATE INDEX "Media_ownerId_idx" ON "Media"("ownerId");

-- CreateIndex
CREATE INDEX "Media_status_idx" ON "Media"("status");

-- CreateIndex
CREATE UNIQUE INDEX "MediaObject_mediaId_key" ON "MediaObject"("mediaId");

-- CreateIndex
CREATE UNIQUE INDEX "Post_slug_key" ON "Post"("slug");

-- CreateIndex
CREATE INDEX "Post_campaignId_createdAt_idx" ON "Post"("campaignId", "createdAt");

-- CreateIndex
CREATE INDEX "Post_format_createdAt_idx" ON "Post"("format", "createdAt");

-- CreateIndex
CREATE INDEX "Post_createdAt_idx" ON "Post"("createdAt");

-- CreateIndex
CREATE INDEX "PostMedia_mediaId_idx" ON "PostMedia"("mediaId");

-- CreateIndex
CREATE UNIQUE INDEX "PostMedia_postId_mediaId_key" ON "PostMedia"("postId", "mediaId");

-- CreateIndex
CREATE INDEX "PostTopic_topicId_idx" ON "PostTopic"("topicId");

-- CreateIndex
CREATE UNIQUE INDEX "PostTopic_postId_topicId_key" ON "PostTopic"("postId", "topicId");

-- CreateIndex
CREATE UNIQUE INDEX "DebateChallenge_requestId_key" ON "DebateChallenge"("requestId");

-- CreateIndex
CREATE INDEX "DebateChallenge_status_idx" ON "DebateChallenge"("status");

-- CreateIndex
CREATE INDEX "DebateChallenge_initiatorCampaignId_idx" ON "DebateChallenge"("initiatorCampaignId");

-- CreateIndex
CREATE UNIQUE INDEX "DebateChallengeInvitee_challengeId_campaignId_key" ON "DebateChallengeInvitee"("challengeId", "campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "Debate_challengeId_key" ON "Debate"("challengeId");

-- CreateIndex
CREATE UNIQUE INDEX "Debate_channelId_key" ON "Debate"("channelId");

-- CreateIndex
CREATE INDEX "Debate_status_startAt_idx" ON "Debate"("status", "startAt");

-- CreateIndex
CREATE INDEX "DebateParticipant_campaignId_idx" ON "DebateParticipant"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "DebateParticipant_debateId_campaignId_key" ON "DebateParticipant"("debateId", "campaignId");

-- CreateIndex
CREATE INDEX "DebateAudienceVote_debateId_idx" ON "DebateAudienceVote"("debateId");

-- CreateIndex
CREATE UNIQUE INDEX "DebateAudienceVote_debateId_voterId_key" ON "DebateAudienceVote"("debateId", "voterId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_handle_key" ON "Organization"("handle");

-- CreateIndex
CREATE INDEX "Organization_isApproved_idx" ON "Organization"("isApproved");

-- CreateIndex
CREATE UNIQUE INDEX "Endorsement_requestId_key" ON "Endorsement"("requestId");

-- CreateIndex
CREATE INDEX "Endorsement_campaignId_idx" ON "Endorsement"("campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "Session_rotatedFromId_key" ON "Session"("rotatedFromId");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "Session_revokedAt_idx" ON "Session"("revokedAt");

-- CreateIndex
CREATE UNIQUE INDEX "IdentityAssurance_userId_key" ON "IdentityAssurance"("userId");

-- CreateIndex
CREATE INDEX "IdentityAssurance_status_idx" ON "IdentityAssurance"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_channelId_key" ON "Conversation"("channelId");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_directKey_key" ON "Conversation"("directKey");

-- CreateIndex
CREATE INDEX "Conversation_isGroup_idx" ON "Conversation"("isGroup");

-- CreateIndex
CREATE INDEX "ConversationParticipant_userId_idx" ON "ConversationParticipant"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ConversationParticipant_conversationId_userId_key" ON "ConversationParticipant"("conversationId", "userId");

-- CreateIndex
CREATE INDEX "Message_channelId_createdAt_idx" ON "Message"("channelId", "createdAt");

-- CreateIndex
CREATE INDEX "Message_senderId_idx" ON "Message"("senderId");

-- CreateIndex
CREATE UNIQUE INDEX "Message_channelId_sequence_key" ON "Message"("channelId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "Message_channelId_senderId_clientId_key" ON "Message"("channelId", "senderId", "clientId");

-- CreateIndex
CREATE INDEX "Report_subjectType_subjectId_idx" ON "Report"("subjectType", "subjectId");

-- CreateIndex
CREATE INDEX "Report_status_idx" ON "Report"("status");

-- CreateIndex
CREATE INDEX "ModerationCase_status_priority_idx" ON "ModerationCase"("status", "priority");

-- CreateIndex
CREATE INDEX "ModerationCase_subjectType_subjectId_idx" ON "ModerationCase"("subjectType", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "ModerationAction_requestId_key" ON "ModerationAction"("requestId");

-- CreateIndex
CREATE INDEX "ModerationAction_caseId_idx" ON "ModerationAction"("caseId");

-- CreateIndex
CREATE INDEX "ModerationAction_targetType_targetId_idx" ON "ModerationAction"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_userId_groupKey_idx" ON "Notification"("userId", "groupKey");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_userId_dedupeKey_key" ON "Notification"("userId", "dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "Party_handle_key" ON "Party"("handle");

-- CreateIndex
CREATE INDEX "Party_status_idx" ON "Party"("status");

-- CreateIndex
CREATE INDEX "PartyMembership_partyId_status_idx" ON "PartyMembership"("partyId", "status");

-- CreateIndex
CREATE INDEX "PartyMembership_userId_status_idx" ON "PartyMembership"("userId", "status");

-- CreateIndex
CREATE INDEX "PartyAffiliationHistory_campaignId_startAt_idx" ON "PartyAffiliationHistory"("campaignId", "startAt");

-- CreateIndex
CREATE INDEX "PartyAffiliationHistory_partyId_idx" ON "PartyAffiliationHistory"("partyId");

-- CreateIndex
CREATE INDEX "Draft_ownerId_context_idx" ON "Draft"("ownerId", "context");

-- CreateIndex
CREATE INDEX "AuditEvent_subjectType_subjectId_createdAt_idx" ON "AuditEvent"("subjectType", "subjectId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditEvent_actorId_createdAt_idx" ON "AuditEvent"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "DomainEventOutbox_publishedAt_idx" ON "DomainEventOutbox"("publishedAt");

-- CreateIndex
CREATE INDEX "DomainEventOutbox_entityType_entityId_idx" ON "DomainEventOutbox"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "DomainEventOutbox_correlationId_idx" ON "DomainEventOutbox"("correlationId");

-- CreateIndex
CREATE INDEX "DomainEventDelivery_consumer_processedAt_idx" ON "DomainEventDelivery"("consumer", "processedAt");

-- CreateIndex
CREATE UNIQUE INDEX "DomainEventDelivery_eventId_consumer_key" ON "DomainEventDelivery"("eventId", "consumer");

-- CreateIndex
CREATE UNIQUE INDEX "Poll_slug_key" ON "Poll"("slug");

-- CreateIndex
CREATE INDEX "Poll_status_startAt_idx" ON "Poll"("status", "startAt");

-- CreateIndex
CREATE INDEX "Poll_ownerCampaignId_idx" ON "Poll"("ownerCampaignId");

-- CreateIndex
CREATE INDEX "Poll_ownerPartyId_idx" ON "Poll"("ownerPartyId");

-- CreateIndex
CREATE INDEX "Poll_debateId_idx" ON "Poll"("debateId");

-- CreateIndex
CREATE INDEX "PollQuestion_pollId_idx" ON "PollQuestion"("pollId");

-- CreateIndex
CREATE INDEX "PollQuestion_questionVersionId_idx" ON "PollQuestion"("questionVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "PollQuestion_pollId_order_key" ON "PollQuestion"("pollId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "PollResponse_requestId_key" ON "PollResponse"("requestId");

-- CreateIndex
CREATE INDEX "PollResponse_respondentId_idx" ON "PollResponse"("respondentId");

-- CreateIndex
CREATE UNIQUE INDEX "PollResponse_pollId_respondentId_key" ON "PollResponse"("pollId", "respondentId");

-- CreateIndex
CREATE UNIQUE INDEX "PollAnswer_requestId_key" ON "PollAnswer"("requestId");

-- CreateIndex
CREATE INDEX "PollAnswer_pollResponseId_pollQuestionId_isCurrent_idx" ON "PollAnswer"("pollResponseId", "pollQuestionId", "isCurrent");

-- CreateIndex
CREATE UNIQUE INDEX "PollAnswer_pollResponseId_pollQuestionId_revision_key" ON "PollAnswer"("pollResponseId", "pollQuestionId", "revision");

-- CreateIndex
CREATE INDEX "Question_status_locale_idx" ON "Question"("status", "locale");

-- CreateIndex
CREATE INDEX "Question_topicId_idx" ON "Question"("topicId");

-- CreateIndex
CREATE UNIQUE INDEX "Question_code_version_key" ON "Question"("code", "version");

-- CreateIndex
CREATE UNIQUE INDEX "RiverItem_dedupeKey_key" ON "RiverItem"("dedupeKey");

-- CreateIndex
CREATE UNIQUE INDEX "RiverItem_producingEventId_key" ON "RiverItem"("producingEventId");

-- CreateIndex
CREATE INDEX "RiverItem_visibility_publishedAt_id_idx" ON "RiverItem"("visibility", "publishedAt", "id");

-- CreateIndex
CREATE INDEX "RiverItem_creatorCampaignId_idx" ON "RiverItem"("creatorCampaignId");

-- CreateIndex
CREATE INDEX "RiverItem_partyId_idx" ON "RiverItem"("partyId");

-- CreateIndex
CREATE INDEX "RiverItem_sourceEntityType_sourceEntityId_idx" ON "RiverItem"("sourceEntityType", "sourceEntityId");

-- CreateIndex
CREATE INDEX "RiverItemTopic_topicId_idx" ON "RiverItemTopic"("topicId");

-- CreateIndex
CREATE UNIQUE INDEX "RiverItemTopic_riverItemId_topicId_key" ON "RiverItemTopic"("riverItemId", "topicId");

-- CreateIndex
CREATE INDEX "Comment_subjectType_subjectId_createdAt_idx" ON "Comment"("subjectType", "subjectId", "createdAt");

-- CreateIndex
CREATE INDEX "Comment_parentId_idx" ON "Comment"("parentId");

-- CreateIndex
CREATE INDEX "Comment_authorId_idx" ON "Comment"("authorId");

-- CreateIndex
CREATE INDEX "Response_subjectType_subjectId_idx" ON "Response"("subjectType", "subjectId");

-- CreateIndex
CREATE UNIQUE INDEX "Response_subjectType_subjectId_authorId_kind_key" ON "Response"("subjectType", "subjectId", "authorId", "kind");

-- CreateIndex
CREATE INDEX "Follow_targetType_targetId_idx" ON "Follow"("targetType", "targetId");

-- CreateIndex
CREATE UNIQUE INDEX "Follow_followerId_targetType_targetId_key" ON "Follow"("followerId", "targetType", "targetId");

-- CreateIndex
CREATE UNIQUE INDEX "CandidateVote_requestId_key" ON "CandidateVote"("requestId");

-- CreateIndex
CREATE INDEX "CandidateVote_voterId_campaignId_createdAt_idx" ON "CandidateVote"("voterId", "campaignId", "createdAt");

-- CreateIndex
CREATE INDEX "CandidateVote_campaignId_createdAt_idx" ON "CandidateVote"("campaignId", "createdAt");

-- CreateIndex
CREATE INDEX "Election_kind_status_idx" ON "Election"("kind", "status");

-- CreateIndex
CREATE INDEX "Election_partyId_idx" ON "Election"("partyId");

-- CreateIndex
CREATE INDEX "ElectionCandidate_electionId_idx" ON "ElectionCandidate"("electionId");

-- CreateIndex
CREATE UNIQUE INDEX "ElectionCandidate_electionId_campaignId_key" ON "ElectionCandidate"("electionId", "campaignId");

-- CreateIndex
CREATE UNIQUE INDEX "ElectionBallot_electionId_voterId_key" ON "ElectionBallot"("electionId", "voterId");

-- CreateIndex
CREATE INDEX "ElectionVote_electionCandidateId_idx" ON "ElectionVote"("electionCandidateId");

-- CreateIndex
CREATE UNIQUE INDEX "ElectionVote_ballotId_electionCandidateId_key" ON "ElectionVote"("ballotId", "electionCandidateId");

-- CreateIndex
CREATE INDEX "RankingSnapshot_windowType_periodKey_rank_idx" ON "RankingSnapshot"("windowType", "periodKey", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "RankingSnapshot_windowType_periodKey_campaignId_key" ON "RankingSnapshot"("windowType", "periodKey", "campaignId");

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_portraitMediaId_fkey" FOREIGN KEY ("portraitMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_introVideoMediaId_fkey" FOREIGN KEY ("introVideoMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Campaign" ADD CONSTRAINT "Campaign_currentPartyId_fkey" FOREIGN KEY ("currentPartyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Position" ADD CONSTRAINT "Position_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Position" ADD CONSTRAINT "Position_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Topic" ADD CONSTRAINT "Topic_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Topic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Media" ADD CONSTRAINT "Media_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaObject" ADD CONSTRAINT "MediaObject_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_thumbnailMediaId_fkey" FOREIGN KEY ("thumbnailMediaId") REFERENCES "Media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostMedia" ADD CONSTRAINT "PostMedia_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostMedia" ADD CONSTRAINT "PostMedia_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "Media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostTopic" ADD CONSTRAINT "PostTopic_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostTopic" ADD CONSTRAINT "PostTopic_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateChallenge" ADD CONSTRAINT "DebateChallenge_initiatorCampaignId_fkey" FOREIGN KEY ("initiatorCampaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateChallenge" ADD CONSTRAINT "DebateChallenge_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateChallengeInvitee" ADD CONSTRAINT "DebateChallengeInvitee_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "DebateChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateChallengeInvitee" ADD CONSTRAINT "DebateChallengeInvitee_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Debate" ADD CONSTRAINT "Debate_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "DebateChallenge"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Debate" ADD CONSTRAINT "Debate_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Debate" ADD CONSTRAINT "Debate_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "MessageChannel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Debate" ADD CONSTRAINT "Debate_thumbnailMediaId_fkey" FOREIGN KEY ("thumbnailMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateParticipant" ADD CONSTRAINT "DebateParticipant_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateParticipant" ADD CONSTRAINT "DebateParticipant_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateAudienceVote" ADD CONSTRAINT "DebateAudienceVote_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateAudienceVote" ADD CONSTRAINT "DebateAudienceVote_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Endorsement" ADD CONSTRAINT "Endorsement_endorserUserId_fkey" FOREIGN KEY ("endorserUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Endorsement" ADD CONSTRAINT "Endorsement_endorserPartyId_fkey" FOREIGN KEY ("endorserPartyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Endorsement" ADD CONSTRAINT "Endorsement_endorserOrganizationId_fkey" FOREIGN KEY ("endorserOrganizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Endorsement" ADD CONSTRAINT "Endorsement_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_rotatedFromId_fkey" FOREIGN KEY ("rotatedFromId") REFERENCES "Session"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdentityAssurance" ADD CONSTRAINT "IdentityAssurance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IdentityAssurance" ADD CONSTRAINT "IdentityAssurance_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "MessageChannel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationParticipant" ADD CONSTRAINT "ConversationParticipant_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConversationParticipant" ADD CONSTRAINT "ConversationParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES "MessageChannel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_attachmentMediaId_fkey" FOREIGN KEY ("attachmentMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "ModerationCase"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationCase" ADD CONSTRAINT "ModerationCase_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationAction" ADD CONSTRAINT "ModerationAction_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "ModerationCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationAction" ADD CONSTRAINT "ModerationAction_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Party" ADD CONSTRAINT "Party_leaderCampaignId_fkey" FOREIGN KEY ("leaderCampaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartyMembership" ADD CONSTRAINT "PartyMembership_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartyMembership" ADD CONSTRAINT "PartyMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartyAffiliationHistory" ADD CONSTRAINT "PartyAffiliationHistory_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PartyAffiliationHistory" ADD CONSTRAINT "PartyAffiliationHistory_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Draft" ADD CONSTRAINT "Draft_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DomainEventDelivery" ADD CONSTRAINT "DomainEventDelivery_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "DomainEventOutbox"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Poll" ADD CONSTRAINT "Poll_ownerCampaignId_fkey" FOREIGN KEY ("ownerCampaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Poll" ADD CONSTRAINT "Poll_ownerPartyId_fkey" FOREIGN KEY ("ownerPartyId") REFERENCES "Party"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Poll" ADD CONSTRAINT "Poll_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Poll" ADD CONSTRAINT "Poll_thumbnailMediaId_fkey" FOREIGN KEY ("thumbnailMediaId") REFERENCES "Media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollQuestion" ADD CONSTRAINT "PollQuestion_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "Poll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollQuestion" ADD CONSTRAINT "PollQuestion_questionVersionId_fkey" FOREIGN KEY ("questionVersionId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollResponse" ADD CONSTRAINT "PollResponse_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "Poll"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollResponse" ADD CONSTRAINT "PollResponse_respondentId_fkey" FOREIGN KEY ("respondentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollAnswer" ADD CONSTRAINT "PollAnswer_pollResponseId_fkey" FOREIGN KEY ("pollResponseId") REFERENCES "PollResponse"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollAnswer" ADD CONSTRAINT "PollAnswer_pollQuestionId_fkey" FOREIGN KEY ("pollQuestionId") REFERENCES "PollQuestion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PollAnswer" ADD CONSTRAINT "PollAnswer_supersedesId_fkey" FOREIGN KEY ("supersedesId") REFERENCES "PollAnswer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Question" ADD CONSTRAINT "Question_previousVersionId_fkey" FOREIGN KEY ("previousVersionId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiverItem" ADD CONSTRAINT "RiverItem_creatorCampaignId_fkey" FOREIGN KEY ("creatorCampaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiverItem" ADD CONSTRAINT "RiverItem_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiverItemTopic" ADD CONSTRAINT "RiverItemTopic_riverItemId_fkey" FOREIGN KEY ("riverItemId") REFERENCES "RiverItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RiverItemTopic" ADD CONSTRAINT "RiverItemTopic_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Comment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Response" ADD CONSTRAINT "Response_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Follow" ADD CONSTRAINT "Follow_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateVote" ADD CONSTRAINT "CandidateVote_voterId_fkey" FOREIGN KEY ("voterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CandidateVote" ADD CONSTRAINT "CandidateVote_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Election" ADD CONSTRAINT "Election_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectionCandidate" ADD CONSTRAINT "ElectionCandidate_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "Election"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectionCandidate" ADD CONSTRAINT "ElectionCandidate_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectionBallot" ADD CONSTRAINT "ElectionBallot_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "Election"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectionBallot" ADD CONSTRAINT "ElectionBallot_voterId_fkey" FOREIGN KEY ("voterId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectionVote" ADD CONSTRAINT "ElectionVote_ballotId_fkey" FOREIGN KEY ("ballotId") REFERENCES "ElectionBallot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ElectionVote" ADD CONSTRAINT "ElectionVote_electionCandidateId_fkey" FOREIGN KEY ("electionCandidateId") REFERENCES "ElectionCandidate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RankingSnapshot" ADD CONSTRAINT "RankingSnapshot_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

