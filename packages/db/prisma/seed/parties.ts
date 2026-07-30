import { db } from '../../src/client'
import type { SeededUser } from './users'
import { PARTIES, SEED_NOW, daysAgo, faker, pickN } from './data'

export async function seedParties(
  users: SeededUser[],
  campaigns: Awaited<ReturnType<typeof import('./campaigns').seedCampaigns>>,
) {
  const activeCampaigns = campaigns.filter((c) => c.status === 'ACTIVE')
  const parties: Awaited<ReturnType<typeof db.party.create>>[] = []

  // First N active campaigns become party leaders, one per party.
  for (let i = 0; i < PARTIES.length; i++) {
    const spec = PARTIES[i]!
    const leaderCampaign = activeCampaigns[i]
    const party = await db.party.create({
      data: {
        handle: spec.handle,
        name: spec.name,
        platformStatement: spec.platformStatement,
        leaderCampaignId: leaderCampaign?.id,
        status: 'ACTIVE',
      },
    })
    parties.push(party)

    if (leaderCampaign) {
      await db.campaign.update({ where: { id: leaderCampaign.id }, data: { currentPartyId: party.id } })
      await db.partyMembership.create({
        data: {
          partyId: party.id,
          userId: leaderCampaign.ownerId,
          role: 'LEADER',
          status: 'ACTIVE',
          joinedAt: daysAgo(200),
        },
      })
      await db.partyAffiliationHistory.create({
        data: { campaignId: leaderCampaign.id, partyId: party.id, startAt: daysAgo(200) },
      })
    }
  }

  // A handful of rank-and-file members per party, drawn from the general
  // user pool (party membership isn't limited to candidates).
  let membershipCount = 4 // the 4 leaders already created
  for (const party of parties) {
    const members = pickN(
      users.filter((u) => u.role === 'MEMBER'),
      faker.number.int({ min: 3, max: 6 }),
    )
    for (const member of members) {
      const existing = await db.partyMembership.findFirst({ where: { partyId: party.id, userId: member.id } })
      if (existing) continue
      await db.partyMembership.create({
        data: {
          partyId: party.id,
          userId: member.id,
          role: faker.datatype.boolean({ probability: 0.15 }) ? 'MODERATOR' : 'MEMBER',
          status: 'ACTIVE',
          joinedAt: faker.date.recent({ days: 180, refDate: SEED_NOW }),
        },
      })
      membershipCount++
    }
  }

  // A few more active campaigns affiliate (non-leader) with a party.
  const remainingActive = activeCampaigns.slice(PARTIES.length)
  let affiliationCount = PARTIES.length
  for (let i = 0; i < Math.min(3, remainingActive.length); i++) {
    const campaign = remainingActive[i]!
    const party = parties[i % parties.length]!
    await db.campaign.update({ where: { id: campaign.id }, data: { currentPartyId: party.id } })
    await db.partyAffiliationHistory.create({
      data: { campaignId: campaign.id, partyId: party.id, startAt: daysAgo(120) },
    })
    affiliationCount++
  }

  // Party-switch example: a campaign affiliated with one party in the past,
  // left, and now affiliates with a different one — the transparency
  // record should show both rows, not just the current one.
  const switcher = remainingActive[3]
  if (switcher && parties.length >= 2) {
    await db.campaign.update({ where: { id: switcher.id }, data: { currentPartyId: parties[1]!.id } })
    await db.partyAffiliationHistory.create({
      data: {
        campaignId: switcher.id,
        partyId: parties[0]!.id,
        startAt: daysAgo(300),
        endAt: daysAgo(100),
      },
    })
    await db.partyAffiliationHistory.create({
      data: { campaignId: switcher.id, partyId: parties[1]!.id, startAt: daysAgo(100) },
    })
    affiliationCount += 2
  }

  console.log(
    `  ✓ ${parties.length} parties, ${membershipCount} memberships, ${affiliationCount} affiliation records`,
  )
  return parties
}
