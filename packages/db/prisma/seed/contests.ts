import { db } from '../../src/client'
import type { SeededUser } from './users'

type CampaignRow = Awaited<ReturnType<typeof db.campaign.findFirstOrThrow>>
type ContestKind = 'OFFICE_ELECTION' | 'PREFERENCE' | 'AWARD' | 'RANKING'

const DAY = 86_400_000
// Unlike historical content fixtures, contest phases must be usable whenever
// a developer reseeds. Anchor their deadlines to this seed run so "OPEN" and
// "NOMINATIONS_OPEN" mean what the UI says today.
const CONTEST_NOW = new Date()
const contestDaysAgo = (days: number) => new Date(CONTEST_NOW.getTime() - days * DAY)

const SPECS: Array<{
  title: string
  slug: string
  kind: ContestKind
  categorySlug: string
  description: string
  options: string[]
  phase?: 'NOMINATIONS' | 'OPEN' | 'REVIEW' | 'FINALIZED'
}> = [
  { title: 'Community Chair Election', slug: 'community-chair-election', kind: 'OFFICE_ELECTION', categorySlug: 'elections-politics', description: 'Choose a community representative from active platform campaigns.', options: [], phase: 'OPEN' },
  { title: 'Neighborhood Council Representative', slug: 'neighborhood-council-representative', kind: 'OFFICE_ELECTION', categorySlug: 'elections-politics', description: 'Elect a campaign to represent members in community planning discussions for a six-month term.', options: [], phase: 'OPEN' },
  { title: 'Best Song of the 1960s', slug: 'best-song-of-the-1960s', kind: 'PREFERENCE', categorySlug: 'elections-music', description: 'A community vote on the song that best represents the decade.', options: ['A Change Is Gonna Come', 'God Only Knows', 'Respect', 'Like a Rolling Stone', 'What a Wonderful World'], phase: 'OPEN' },
  { title: 'Greatest Science-Fiction Film', slug: 'greatest-science-fiction-film', kind: 'RANKING', categorySlug: 'elections-film-tv', description: 'Which film most changed the possibilities of science fiction?', options: ['2001: A Space Odyssey', 'Blade Runner', 'Alien', 'The Matrix', 'Arrival'], phase: 'OPEN' },
  { title: 'Best Television Finale', slug: 'best-television-finale', kind: 'PREFERENCE', categorySlug: 'elections-film-tv', description: 'Choose the finale that most successfully completed its series.', options: ['Six Feet Under', 'The Good Place', 'The Americans', 'Mad Men', 'The Leftovers'], phase: 'FINALIZED' },
  { title: 'Most Iconic Sports Comeback', slug: 'most-iconic-sports-comeback', kind: 'AWARD', categorySlug: 'elections-sports', description: 'Recognize the comeback that still feels impossible.', options: ['Cavaliers, 2016 Finals', 'Red Sox, 2004 ALCS', 'Liverpool, 2005 Champions League', 'Patriots, Super Bowl LI'], phase: 'FINALIZED' },
  { title: 'Greatest Individual Sports Season', slug: 'greatest-individual-sports-season', kind: 'RANKING', categorySlug: 'elections-sports', description: 'Compare peak seasons across sports by dominance, stakes, and lasting influence.', options: ['Wayne Gretzky, 1985–86', 'Michael Jordan, 1990–91', 'Serena Williams, 2013', 'Tiger Woods, 2000', 'Shohei Ohtani, 2021'], phase: 'OPEN' },
  { title: 'Most Influential Novel', slug: 'most-influential-novel', kind: 'RANKING', categorySlug: 'elections-books', description: 'Rank influence by cultural reach, ideas, and enduring conversation.', options: ['Don Quixote', 'Frankenstein', '1984', 'Beloved', 'One Hundred Years of Solitude'], phase: 'OPEN' },
  { title: 'Best Short Book for a Long Conversation', slug: 'best-short-book-long-conversation', kind: 'PREFERENCE', categorySlug: 'elections-books', description: 'Choose a book under 250 pages that rewards discussion and rereading.', options: ['The Death of Ivan Ilyich', 'The Fire Next Time', 'The Little Prince', 'Of Mice and Men', 'A Room of One’s Own'], phase: 'OPEN' },
  { title: 'The Essential Pizza Style', slug: 'essential-pizza-style', kind: 'PREFERENCE', categorySlug: 'elections-food', description: 'One final vote for the pizza style you would preserve.', options: ['Neapolitan', 'New York', 'Chicago deep dish', 'Detroit', 'Sicilian'], phase: 'NOMINATIONS' },
  { title: 'Best Breakfast Format', slug: 'best-breakfast-format', kind: 'PREFERENCE', categorySlug: 'elections-food', description: 'Choose the breakfast format with the best balance of comfort, convenience, and range.', options: ['Breakfast sandwich', 'Full cooked breakfast', 'Pastry and coffee', 'Rice and savory sides', 'Yogurt and fruit'], phase: 'OPEN' },
  { title: 'City With the Best Public Spaces', slug: 'best-public-spaces', kind: 'AWARD', categorySlug: 'elections-places', description: 'Celebrate cities whose parks, plazas, and streets invite public life.', options: ['Copenhagen', 'Mexico City', 'Paris', 'Singapore', 'Tokyo'], phase: 'OPEN' },
  { title: 'Most Rewarding Train Journey', slug: 'most-rewarding-train-journey', kind: 'AWARD', categorySlug: 'elections-places', description: 'Recognize a rail journey for scenery, cultural connection, and the experience of travel itself.', options: ['Rocky Mountaineer', 'West Highland Line', 'Bernina Express', 'Coast Starlight', 'Darjeeling Himalayan Railway'], phase: 'OPEN' },
  { title: 'Most Important Consumer Technology', slug: 'most-important-consumer-technology', kind: 'RANKING', categorySlug: 'elections-technology', description: 'Which product category most changed ordinary daily life?', options: ['Personal computer', 'Smartphone', 'Digital camera', 'GPS navigation', 'E-reader'], phase: 'OPEN' },
  { title: 'Community Builder Award', slug: 'community-builder-award', kind: 'AWARD', categorySlug: 'elections-community', description: 'Recognize the habit that contributes most to a healthy community.', options: ['Welcoming newcomers', 'Organizing mutual aid', 'Teaching useful skills', 'Maintaining public spaces'], phase: 'NOMINATIONS' },
  { title: 'Most Valuable Community Tradition', slug: 'most-valuable-community-tradition', kind: 'RANKING', categorySlug: 'elections-community', description: 'Rank recurring traditions by their ability to create belonging across generations.', options: ['Neighborhood meal', 'Volunteer day', 'Public festival', 'Skill-sharing workshop', 'Local storytelling night'], phase: 'OPEN' },
  { title: 'Best Live Album', slug: 'best-live-album', kind: 'PREFERENCE', categorySlug: 'elections-music', description: 'Choose the live record that best captures a singular performance.', options: ['Live at the Apollo', 'At Folsom Prison', 'Stop Making Sense', 'The Last Waltz'], phase: 'FINALIZED' },
  { title: 'Best Everyday Kitchen Tool', slug: 'best-kitchen-tool', kind: 'PREFERENCE', categorySlug: 'elections-technology', description: 'The simple tool that earns its place in every kitchen.', options: ['Chef’s knife', 'Cast-iron skillet', 'Microplane', 'Immersion blender', 'Digital scale'], phase: 'OPEN' },
]

function schedule(phase: 'NOMINATIONS' | 'OPEN' | 'REVIEW' | 'FINALIZED') {
  if (phase === 'NOMINATIONS') return {
    status: 'NOMINATIONS_OPEN' as const,
    nominationStartAt: contestDaysAgo(2), nominationEndAt: new Date(CONTEST_NOW.getTime() + 2 * DAY),
    votingStartAt: new Date(CONTEST_NOW.getTime() + 3 * DAY), votingEndAt: new Date(CONTEST_NOW.getTime() + 7 * DAY), reviewEndsAt: new Date(CONTEST_NOW.getTime() + 8 * DAY),
  }
  if (phase === 'REVIEW') return {
    status: 'UNDER_REVIEW' as const,
    nominationStartAt: contestDaysAgo(14), nominationEndAt: contestDaysAgo(10),
    votingStartAt: contestDaysAgo(9), votingEndAt: contestDaysAgo(1), reviewEndsAt: new Date(CONTEST_NOW.getTime() + DAY),
  }
  if (phase === 'FINALIZED') return {
    status: 'FINALIZED' as const,
    nominationStartAt: contestDaysAgo(35), nominationEndAt: contestDaysAgo(30),
    votingStartAt: contestDaysAgo(29), votingEndAt: contestDaysAgo(15), reviewEndsAt: contestDaysAgo(14),
  }
  return {
    status: 'OPEN' as const,
    nominationStartAt: contestDaysAgo(10), nominationEndAt: contestDaysAgo(4),
    votingStartAt: contestDaysAgo(3), votingEndAt: new Date(CONTEST_NOW.getTime() + 4 * DAY), reviewEndsAt: new Date(CONTEST_NOW.getTime() + 5 * DAY),
  }
}

export async function seedContests(users: SeededUser[], campaigns: CampaignRow[]) {
  const creator = users.find((user) => user.role === 'ADMIN') ?? users[0]!
  const candidates = campaigns.filter((campaign) => campaign.status === 'ACTIVE' && campaign.ownerId !== creator.id).slice(0, 5)
  if (candidates.length < 2) return
  const categories = await db.topic.findMany({ where: { parent: { slug: 'contest-categories' } } })
  const categoryBySlug = new Map(categories.map((category) => [category.slug, category]))
  let optionCount = 0
  let ballotCount = 0

  for (const spec of SPECS) {
    const timing = schedule(spec.phase ?? 'OPEN')
    const category = categoryBySlug.get(spec.categorySlug)
    if (!category) throw new Error(`Missing contest category ${spec.categorySlug}`)
    const office = spec.kind === 'OFFICE_ELECTION' ? await db.electionOffice.create({ data: {
      creatorUserId: creator.id,
      title: spec.title.replace(/ Election$/, ''),
      slug: spec.slug.replace(/-election$/, ''),
      description: spec.description,
      scopeType: 'COMMUNITY',
    } }) : null
    const contest = await db.contest.create({ data: {
      creatorUserId: creator.id,
      officeId: office?.id,
      categoryTopicId: category.id,
      kind: spec.kind,
      title: spec.title,
      slug: spec.slug,
      description: spec.description,
      electorateType: 'ALL_LOGGED_IN_USERS',
      ...timing,
      selfNominationEnabled: spec.kind === 'OFFICE_ELECTION',
      quorum: 3,
      termStartsAt: spec.kind === 'OFFICE_ELECTION' ? new Date(CONTEST_NOW.getTime() + 6 * DAY) : null,
      termEndsAt: spec.kind === 'OFFICE_ELECTION' ? new Date(CONTEST_NOW.getTime() + 96 * DAY) : null,
      publishedAt: contestDaysAgo(10),
      policySnapshotJson: { kind: spec.kind, electorateType: 'ALL_LOGGED_IN_USERS', ballotMethod: 'SINGLE_CHOICE', maxSelections: 1, quorum: 3 },
    } })

    const rows = spec.kind === 'OFFICE_ELECTION'
      ? await Promise.all(candidates.slice(0, 3).map((campaign, index) => db.contestOption.create({ data: {
          contestId: contest.id, campaignId: campaign.id, source: 'CREATOR', optionType: 'CAMPAIGN', admissionStatus: 'ELIGIBLE', consentStatus: 'ACCEPTED',
          label: campaign.publicName, sourceSnapshotJson: { id: campaign.id, handle: campaign.handle, publicName: campaign.publicName, portraitMediaId: campaign.portraitMediaId },
          ballotOrder: index + 1, consentedAt: contestDaysAgo(6), acceptedAt: contestDaysAgo(5),
        } })))
      : await Promise.all(spec.options.map((label, index) => db.contestOption.create({ data: {
          contestId: contest.id, source: 'CREATOR', optionType: 'LOCAL_ENTRY', admissionStatus: 'ELIGIBLE', consentStatus: 'NOT_REQUIRED',
          label, sourceSnapshotJson: { label }, ballotOrder: index + 1, acceptedAt: contestDaysAgo(5),
        } })))
    optionCount += rows.length

    if (timing.status !== 'NOMINATIONS_OPEN') {
      const voters = users.filter((user) => user.id !== creator.id).slice(0, Math.min(8, users.length - 1))
      for (let index = 0; index < voters.length; index++) {
        const option = rows[index < 3 ? 0 : (index + SPECS.indexOf(spec)) % rows.length]!
        const ballot = await db.contestBallot.create({ data: {
          contestId: contest.id, voterId: voters[index]!.id, requestId: `seed-${spec.slug}-${voters[index]!.id}`,
          assuranceTier: 'ELEVATED', policyVersion: 'contest-v1', eligibilitySnapshotJson: { source: 'ALL_LOGGED_IN_USERS' },
          policySnapshotJson: { ballotMethod: 'SINGLE_CHOICE', maxSelections: 1 }, castAt: timing.status === 'FINALIZED' ? contestDaysAgo(20 - (index % 5)) : contestDaysAgo(Math.min(2, index % 3)),
        } })
        await db.contestSelection.create({ data: { contestId: contest.id, ballotId: ballot.id, contestOptionId: option.id } })
        ballotCount++
      }
      if (timing.status === 'FINALIZED') {
        const tallies = await db.contestSelection.groupBy({ by: ['contestOptionId'], where: { contestId: contest.id }, _count: { _all: true } })
        const counts = new Map(tallies.map((row) => [row.contestOptionId, row._count._all]))
        const ranked = rows.map((option) => ({ option, votes: counts.get(option.id) ?? 0 })).sort((a, b) => b.votes - a.votes || a.option.id.localeCompare(b.option.id))
        const top = ranked[0]?.votes ?? 0
        const tied = ranked.filter((row) => row.votes === top).length > 1
        const snapshot = await db.contestResultSnapshot.create({ data: {
          contestId: contest.id, resultState: 'UNDER_REVIEW', methodologyVersion: 'contest-v1', eligibleVoterCount: users.length,
          ballotsCast: voters.length, validBallots: voters.length, invalidBallots: 0, quorumMet: voters.length >= contest.quorum, finalizedAt: contestDaysAgo(14),
        } })
        await db.contestResultRow.createMany({ data: ranked.map((row, index) => ({
          contestId: contest.id, snapshotId: snapshot.id, contestOptionId: row.option.id, rank: index + 1, voteCount: row.votes,
          outcome: tied && row.votes === top ? 'TIED' : index === 0 ? 'WINNER' : 'NOT_SELECTED',
        })) })
      }
    }
  }
  console.log(`  ✓ ${SPECS.length} categorized contests, ${optionCount} options, ${ballotCount} ballots`)
}
