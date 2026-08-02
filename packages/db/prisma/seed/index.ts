import { db } from '../../src/client'
import { seedUsers } from './users'
import { seedTopicsAndQuestions } from './topics-questions'
import { seedCampaigns } from './campaigns'
import { seedParties } from './parties'
import { seedPolls } from './polls'
import { seedVotingBacklog } from './voting'
import { seedContests } from './contests'
import { seedDebates } from './debates'
import { seedConversations } from './messaging'
import { seedPostsAndMedia } from './posts'
import { seedComments, seedEndorsements, seedReactionsAndFollows } from './social-engagement'
import { seedNotifications } from './notifications'
import { seedRiverItems } from './river'

// Guards the destructive TRUNCATE below. All three checks must pass, or the
// caller sets ALLOW_DESTRUCTIVE_SEED=true to override the name check
// specifically (NODE_ENV=production is never overridable — there is no
// legitimate reason to run this against a production database).
function assertSafeToReset() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run: NODE_ENV=production. This command TRUNCATEs every content table.')
  }

  const rawUrl = process.env.DATABASE_URL
  if (!rawUrl) throw new Error('DATABASE_URL is not set.')

  let dbName: string
  try {
    dbName = new URL(rawUrl).pathname.replace(/^\//, '')
  } catch {
    throw new Error(`DATABASE_URL is not a valid URL: ${rawUrl}`)
  }

  console.log(`Target database: ${dbName}`)

  const looksLikeDevOrTest = /_dev$|_test$/.test(dbName)
  const overridden = process.env.ALLOW_DESTRUCTIVE_SEED === 'true'

  if (!looksLikeDevOrTest && !overridden) {
    throw new Error(
      `Refusing to reset database "${dbName}" — name must end in _dev or _test.\n` +
        `  Rename it (e.g. ALTER DATABASE "${dbName}" RENAME TO "${dbName}_dev";, then update DATABASE_URL), or\n` +
        `  set ALLOW_DESTRUCTIVE_SEED=true to run anyway.`,
    )
  }
  if (overridden && !looksLikeDevOrTest) {
    console.log(`⚠️  ALLOW_DESTRUCTIVE_SEED=true — resetting "${dbName}" despite its name not ending in _dev/_test.`)
  }
}

// Full reseed, not additive upserts — re-running `pnpm db:seed` wipes every
// content table first. This is a demo/dev dataset generator, not a
// production migration; a hand-maintained upsert path for ~40 interrelated
// generators (users, campaigns, polls with revisions, ranking snapshots
// derived from vote aggregates, message sequences...) would be far more
// fragile than "start clean every time." Same TRUNCATE ... CASCADE list
// used by the test suite's afterEach (apps/server/src/__tests__/helpers/setup.ts).
async function resetDatabase() {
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
      "OfficeTerm", "ContestResultRow", "ContestResultSnapshot", "ContestSelection",
      "ContestBallot", "ContestElector", "ContestOption", "Contest", "ElectionOffice",
      "PartyAffiliationHistory", "PartyMembership", "Party",
      "RankingSnapshot", "ElectionVote", "ElectionBallot", "ElectionCandidate", "Election", "CandidateVote",
      "PollAnswer", "PollResponse", "PollQuestion", "Poll",
      "Question",
      "PostTopic", "PostMedia", "Post", "Media", "Topic",
      "Position", "Campaign",
      "IdentityAssurance", "Session", "User"
    RESTART IDENTITY CASCADE
  `)
}

export async function runSeed() {
  assertSafeToReset()

  console.log('Resetting database...')
  await resetDatabase()

  console.log('\nUsers, topics & questions')
  const users = await seedUsers()
  await seedTopicsAndQuestions()

  console.log('\nCampaigns & positions')
  const campaigns = await seedCampaigns(users)

  console.log('\nParties')
  const parties = await seedParties(users, campaigns)
  // seedParties updates Campaign.currentPartyId in the DB but doesn't
  // mutate the `campaigns` array objects in place — anything downstream
  // that filters on currentPartyId needs the refreshed rows, not the
  // pre-affiliation snapshot from seedCampaigns.
  const campaignsWithParties = await db.campaign.findMany()

  console.log('\nPolls')
  await seedPolls(users, campaignsWithParties, parties)

  console.log('\nVoting backlog & rankings')
  await seedVotingBacklog(users, campaignsWithParties)

  console.log('\nCommunity office contests')
  await seedContests(users, campaignsWithParties)

  console.log('\nDebates')
  await seedDebates(campaignsWithParties)

  console.log('\nDirect messages')
  await seedConversations(users)

  console.log('\nPosts & media')
  const posts = await seedPostsAndMedia(campaignsWithParties)

  console.log('\nComments, reactions, follows, endorsements')
  await seedComments(posts, campaignsWithParties, users)
  await seedReactionsAndFollows(posts, campaignsWithParties, parties, users)
  await seedEndorsements(campaignsWithParties, parties, users)

  console.log('\nNotifications')
  await seedNotifications(users, campaignsWithParties, posts)

  console.log('\nRiver projection')
  await seedRiverItems()

  console.log('\n✅ Seed complete.')
  console.log('   Dev login: alice@example.com / password123 (also bob@, admin@, moderator@)')
}
