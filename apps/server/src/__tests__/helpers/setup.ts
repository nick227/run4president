import { db } from '@project/db'
import { afterEach, beforeEach } from 'vitest'
import { seedTestUsers } from './fixtures'

// Seed fixed test users before every test. Lives here (not only inside
// buildTestApp) so it still runs when a file is filtered with `-t` and
// sibling tests are skipped — vitest can skip hooks registered only via
// a suite that never becomes active. setupFiles always register.
beforeEach(async () => {
  await seedTestUsers()
})

// TRUNCATE ... CASCADE rather than an ordered deleteMany list — with ~35
// models and mostly Restrict-on-delete FKs (schema review round 1, item
// "decide all relation deletion behavior explicitly"), a hand-maintained
// delete order is fragile and silently goes stale as models are added.
// CASCADE resolves dependents regardless of the order listed here.
afterEach(async () => {
  // Hard safeguard: even if testEnv.ts's DATABASE_URL string check were
  // ever bypassed or misconfigured, ask Postgres directly what schema this
  // connection actually resolved to and refuse to TRUNCATE if it's
  // "public" — that's always the real dev/shared schema, never a
  // disposable test one, regardless of what any config file claims.
  const rows = await db.$queryRawUnsafe<{ current_schema: string }[]>(
    'SELECT current_schema()'
  )
  const currentSchema = rows[0]?.current_schema
  if (!currentSchema) throw new Error('Could not determine the active test database schema')
  if (currentSchema === 'public') {
    throw new Error(
      'Refusing to TRUNCATE: current_schema() is "public". This cleanup only ever ' +
        'runs against an isolated test schema — aborting instead of wiping real data.'
    )
  }

  // Retry the TRUNCATE up to 3 times on deadlock (40P01). The RiverWorker
  // uses pg_advisory_xact_lock inside transactions and a concurrent TRUNCATE
  // can deadlock against it transiently. Retrying resolves the contention
  // without needing to coordinate lock order across the two codepaths.
  const truncateSql = `
    TRUNCATE TABLE
      "AuditEvent", "DomainEventDelivery", "DomainEventOutbox", "Draft",
      "RiverItemTopic", "RiverItem",
      "ModerationAction", "ModerationCase", "Report",
      "Notification",
      "Follow", "Response", "Comment",
      "Message", "ConversationParticipant", "Conversation", "MessageChannel",
      "DebateAudienceVote", "DebateParticipant", "Debate", "DebateChallengeInvitee", "DebateChallenge",
      "Endorsement", "Organization",
      "OfficeTerm", "ContestResultRow", "ContestResultSnapshot", "ContestSelection",
      "ContestBallot", "ContestElector", "ContestOption", "Contest", "ElectionOffice",
      "PartyAffiliationHistory", "PartyMembership", "Party",
      "RankingSnapshot", "ElectionVote", "ElectionBallot", "ElectionCandidate", "Election", "CandidateVote",
      "PollAnswer", "PollResponse", "PollQuestion", "Poll",
      "Question",
      "PostTopic", "PostMedia", "Post", "MediaObject", "Media", "Topic",
      "Position", "Campaign",
      "IdentityAssurance", "Session", "User"
    RESTART IDENTITY CASCADE
  `
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await db.$executeRawUnsafe(truncateSql)
      return
    } catch (err: any) {
      if (err?.code === '40P01' && attempt < 3) {
        // Deadlock — wait briefly and retry
        await new Promise((r) => setTimeout(r, 50 * attempt))
        continue
      }
      throw err
    }
  }
})
