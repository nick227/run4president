import { db } from '../../src/client'
import type { SeededUser } from './users'
import { SEED_NOW, faker, daysAgo, pickN } from './data'

const SLOGANS = [
  'Real solutions, not slogans.',
  'A campaign built by neighbors, for neighbors.',
  'Forward, together.',
  'Leadership you can verify.',
  'Putting people before politics.',
  null,
  null, // some campaigns genuinely have no slogan yet
]

const STATEMENT_LONG =
  'I am running because our community deserves leadership that listens before it legislates. ' +
  'For the last decade I have worked on the issues that matter most to working families — ' +
  'affordable healthcare, good schools, and an economy that rewards effort. This campaign is not ' +
  'about me; it is about the neighbors I have knocked on doors for, the small business owners who ' +
  'taught me what real risk looks like, and the students who deserve a system that invests in them ' +
  'instead of burdening them with debt before they have even started their careers. I do not have ' +
  'every answer, but I am committed to being transparent about what I know, what I am still learning, ' +
  'and how I will be held accountable once elected.'

type CampaignPlan = {
  status: 'DRAFT' | 'ACTIVE' | 'SUSPENDED_OWNER' | 'WITHDRAWN' | 'ARCHIVED'
  verificationStatus: 'NONE' | 'PENDING' | 'VERIFIED'
  statementLength: 'long' | 'short' | 'empty'
}

// Deliberately uneven mix — 08_DESIGN_SYSTEM_AND_ACCESSIBILITY.md
// "realistic-content review" wants incomplete/dense/edge-case data in the
// seed, not a uniform happy path.
const PLANS: CampaignPlan[] = [
  { status: 'ACTIVE', verificationStatus: 'VERIFIED', statementLength: 'long' },
  { status: 'ACTIVE', verificationStatus: 'VERIFIED', statementLength: 'short' },
  { status: 'ACTIVE', verificationStatus: 'VERIFIED', statementLength: 'long' },
  { status: 'ACTIVE', verificationStatus: 'PENDING', statementLength: 'short' },
  { status: 'ACTIVE', verificationStatus: 'PENDING', statementLength: 'long' },
  { status: 'ACTIVE', verificationStatus: 'PENDING', statementLength: 'empty' },
  { status: 'ACTIVE', verificationStatus: 'NONE', statementLength: 'short' },
  { status: 'ACTIVE', verificationStatus: 'NONE', statementLength: 'long' },
  { status: 'DRAFT', verificationStatus: 'NONE', statementLength: 'empty' },
  { status: 'DRAFT', verificationStatus: 'NONE', statementLength: 'short' },
  { status: 'SUSPENDED_OWNER', verificationStatus: 'PENDING', statementLength: 'short' },
  { status: 'WITHDRAWN', verificationStatus: 'VERIFIED', statementLength: 'long' },
  { status: 'ARCHIVED', verificationStatus: 'NONE', statementLength: 'short' },
]

function statementFor(length: CampaignPlan['statementLength']) {
  if (length === 'empty') return null
  if (length === 'long') return STATEMENT_LONG
  return faker.lorem.sentences(2)
}

function handleFrom(name: string, index: number) {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
  return `${base}-${index}`.slice(0, 40)
}

export async function seedCampaigns(users: SeededUser[]) {
  // alice always gets the first (nicest, fully verified) campaign so manual
  // dev login as alice has something real to look at immediately.
  const alice = users.find((u) => u.email === 'alice@example.com')!
  const candidatePool = [alice, ...users.filter((u) => u.email !== 'alice@example.com' && u.email !== 'bob@example.com' && u.role === 'MEMBER')]

  const campaigns: Awaited<ReturnType<typeof db.campaign.create>>[] = []

  for (let i = 0; i < PLANS.length; i++) {
    const plan = PLANS[i]!
    const owner = candidatePool[i]
    if (!owner) break

    const name = i === 0 ? 'Alice Chen' : faker.person.fullName()
    const publicName = i === 11 ? `${name} for a Better Tomorrow — Official Campaign Headquarters` : name // one deliberately long name
    const handle = handleFrom(name, i)
    const launchedAt = plan.status === 'DRAFT' ? null : faker.date.between({ from: daysAgo(220), to: daysAgo(3) })

    const campaign = await db.campaign.create({
      data: {
        ownerId: owner.id,
        handle,
        publicName,
        location: faker.datatype.boolean({ probability: 0.85 })
          ? `${faker.location.city()}, ${faker.location.state({ abbreviated: true })}`
          : null,
        slogan: SLOGANS[i % SLOGANS.length] ?? null,
        statement: statementFor(plan.statementLength),
        status: plan.status,
        verificationStatus: plan.verificationStatus,
        portraitMediaId: null, // Media rows attached separately in social.ts once Media exist
        launchedAt,
        suspendedAt: plan.status === 'SUSPENDED_OWNER' ? faker.date.recent({ days: 10, refDate: SEED_NOW }) : null,
        withdrawnAt: plan.status === 'WITHDRAWN' ? faker.date.recent({ days: 30, refDate: SEED_NOW }) : null,
        createdAt: launchedAt ?? faker.date.recent({ days: 14, refDate: SEED_NOW }),
      },
    })
    campaigns.push(campaign)
  }

  // Positions — most active/verified campaigns publish 2-3, one campaign
  // (index 0, alice) gets a superseded version to show the append-only
  // versioning in candidate.record.tsx / the transparency record.
  const topicRows = await db.topic.findMany()
  const activeCampaigns = campaigns.filter((c) => c.status === 'ACTIVE')
  const versioningCampaign = activeCampaigns[0]
  const versioningTopic = topicRows.find((t) => t.slug === 'economy')

  let positionCount = 0
  for (const campaign of activeCampaigns.slice(0, 8)) {
    // Campaign 0 + "economy" is seeded separately below as the deliberate
    // versioning example — exclude it here so the random pick below can't
    // also mint a version=1 row for the same (campaignId, topicId) pair.
    const pool =
      campaign.id === versioningCampaign?.id
        ? topicRows.filter((t) => t.id !== versioningTopic?.id)
        : topicRows
    const topicsForCampaign = pickN(pool, faker.number.int({ min: 1, max: 3 }))
    for (const topic of topicsForCampaign) {
      await db.position.create({
        data: {
          campaignId: campaign.id,
          topicId: topic.id,
          version: 1,
          statement: faker.lorem.sentences(3),
          isCurrent: true,
          createdAt: faker.date.recent({ days: 60, refDate: SEED_NOW }),
        },
      })
      positionCount++
    }
  }

  // Superseded-version example on the first active campaign + the economy topic.
  if (versioningCampaign && versioningTopic) {
    await db.position.create({
      data: {
        campaignId: versioningCampaign.id,
        topicId: versioningTopic.id,
        version: 1,
        statement: 'I support a modest increase to the minimum wage phased in over five years.',
        isCurrent: false,
        createdAt: daysAgo(90),
        supersededAt: daysAgo(20),
      },
    })
    await db.position.create({
      data: {
        campaignId: versioningCampaign.id,
        topicId: versioningTopic.id,
        version: 2,
        statement:
          'After hearing from small business owners across the district, I now support indexing the minimum wage to regional cost of living rather than a flat national number.',
        isCurrent: true,
        createdAt: daysAgo(20),
      },
    })
    positionCount += 2
  }

  console.log(`  ✓ ${campaigns.length} campaigns, ${positionCount} positions`)
  return campaigns
}
