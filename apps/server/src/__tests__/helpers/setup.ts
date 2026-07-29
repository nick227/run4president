import { db } from '@project/db'
import { afterEach } from 'vitest'

// TRUNCATE ... CASCADE rather than an ordered deleteMany list — with ~35
// models and mostly Restrict-on-delete FKs (schema review round 1, item
// "decide all relation deletion behavior explicitly"), a hand-maintained
// delete order is fragile and silently goes stale as models are added.
// CASCADE resolves dependents regardless of the order listed here.
afterEach(async () => {
  await db.$executeRawUnsafe(`
    TRUNCATE TABLE
      "AuditEvent", "DomainEventDelivery", "DomainEventOutbox", "Draft",
      "RiverItemTopic", "RiverItem",
      "ModerationAction", "ModerationCase", "Report",
      "Notification",
      "Follow", "Response", "Comment",
      "Message", "ConversationParticipant", "Conversation", "MessageChannel",
      "DebateParticipant", "Debate", "DebateChallengeInvitee", "DebateChallenge",
      "Endorsement", "Organization",
      "PartyAffiliationHistory", "PartyMembership", "Party",
      "RankingSnapshot", "ElectionVote", "ElectionBallot", "ElectionCandidate", "Election", "CandidateVote",
      "PollAnswer", "PollResponse", "PollQuestion", "Poll",
      "Question",
      "PostTopic", "PostMedia", "Post", "MediaObject", "Media", "Topic",
      "Position", "Campaign",
      "IdentityAssurance", "Session", "User"
    RESTART IDENTITY CASCADE
  `)
})
