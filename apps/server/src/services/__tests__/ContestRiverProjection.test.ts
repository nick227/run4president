import { describe, expect, it } from 'vitest'
import {
  buildContestRiverProjection,
  type ContestProjectionSource,
} from '../ContestRiverProjection'

function source(overrides: Partial<ContestProjectionSource> = {}): ContestProjectionSource {
  return {
    id: 'contest-1',
    kind: 'OFFICE_ELECTION',
    status: 'FINALIZED',
    visibility: 'PUBLIC',
    title: 'Community chair',
    description: 'Choose a chair.',
    resultState: 'UNDER_REVIEW',
    electorateType: 'ALL_LOGGED_IN_USERS',
    electoratePartyId: null,
    publishedAt: new Date('2026-01-01T00:00:00Z'),
    createdAt: new Date('2025-12-01T00:00:00Z'),
    votingStartAt: new Date('2026-01-02T00:00:00Z'),
    votingEndAt: new Date('2026-01-03T00:00:00Z'),
    categoryTopic: { id: 'topic-1', slug: 'community', name: 'Community' },
    office: { title: 'Chair' },
    creator: {
      campaign: {
        id: 'campaign-1',
        publicName: 'Alex Example',
        status: 'ACTIVE',
        portraitMedia: { url: '/portrait.jpg', thumbnailUrl: '/portrait-thumb.jpg' },
      },
    },
    ...overrides,
  }
}

describe('buildContestRiverProjection', () => {
  it('attributes an active creator campaign and maps the public vote type', () => {
    const projection = buildContestRiverProjection({ contest: source(), eligibleOptionCount: 2, result: null, term: null })
    expect(projection).toMatchObject({
      creatorType: 'CAMPAIGN',
      creatorCampaignId: 'campaign-1',
      suppressed: false,
      renderKind: 'contest',
      renderPayload: {
        publicType: 'ELECTION',
        creatorDisplayName: 'Alex Example',
        creatorAvatarUrl: '/portrait-thumb.jpg',
      },
    })
  })

  it('emits no arbitrary winner for a tied result', () => {
    const projection = buildContestRiverProjection({
      contest: source(),
      eligibleOptionCount: 2,
      term: null,
      result: {
        id: 'snapshot-1',
        finalizedAt: new Date('2026-01-04T00:00:00Z'),
        generatedAt: new Date('2026-01-04T00:00:00Z'),
        ballotsCast: 10,
        quorumMet: true,
        rows: [
          { outcome: 'TIED', voteCount: 5, option: { id: 'one', campaignId: 'campaign-1', label: 'One' } },
          { outcome: 'TIED', voteCount: 5, option: { id: 'two', campaignId: 'campaign-2', label: 'Two' } },
        ],
      },
    })
    expect(projection.renderPayload.result).toMatchObject({ tied: true, winner: null })
  })

  it.each([
    ['DRAFT', 'PUBLIC'],
    ['FINALIZED', 'UNLISTED'],
    ['FINALIZED', 'PRIVATE'],
  ] as const)('suppresses %s/%s using the public discovery policy', (status, visibility) => {
    const projection = buildContestRiverProjection({
      contest: source({ status, visibility }),
      eligibleOptionCount: 0,
      result: null,
      term: null,
    })
    expect(projection.suppressed).toBe(true)
  })
})
