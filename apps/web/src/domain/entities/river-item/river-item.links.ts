import type { RiverItem } from '@/domain/entities/river-item/river-item.model'
import { RIVER_RENDER_KIND } from '@/domain/entities/river-item/river-item.kinds'

/** Destination for the item's own record (title link). */
export function riverItemHref(item: RiverItem): string {
  const id = item.sourceEntityId
  switch (item.sourceEntityType) {
    case 'Post':
      return `/posts/${id}`
    case 'Poll':
      return `/polls/${id}`
    case 'Debate':
      return `/debates/${id}`
    case 'Contest':
      return item.renderPayload.contestKind === 'OFFICE_ELECTION'
        ? `/elections/${id}`
        : `/community-votes/${id}`
    case 'Party':
      return `/parties/${id}`
    case 'Campaign':
      return `/campaigns/${id}`
    default:
      if (item.creatorCampaignId) return `/campaigns/${item.creatorCampaignId}`
      return `/`
  }
}

export function riverItemTypeLabel(item: RiverItem): string {
  switch (item.sourceEntityType) {
    case 'Post':
      if (item.renderKind === RIVER_RENDER_KIND.postStory) return 'Story'
      return item.creatorType === 'SYSTEM' ? 'System post' : 'Candidate post'
    case 'Poll':
      return 'Poll'
    case 'Debate':
      return item.renderPayload.lifecycleState === 'PAST' ? 'Debate record' : 'Debate'
    case 'Contest': {
      const publicType = item.renderPayload.publicType
      if (publicType === 'ELECTION') return 'Election'
      if (publicType === 'RANKING') return 'Ranking'
      if (publicType === 'AWARD') return 'Award'
      return 'Community choice'
    }
    case 'Party':
      return 'Party'
    case 'Campaign':
      return 'Campaign'
    default:
      return item.renderKind
  }
}

/** Campaign HQ for the authoring candidate, when the item has one. */
export function riverCreatorHref(item: RiverItem): string | null {
  if (item.creatorCampaignId) return `/campaigns/${item.creatorCampaignId}`
  if (item.sourceEntityType === 'Campaign') return `/campaigns/${item.sourceEntityId}`
  return null
}

/** Party page when the item is party-scoped or party-authored. */
export function riverPartyHref(item: RiverItem): string | null {
  if (item.sourceEntityType === 'Party') return `/parties/${item.sourceEntityId}`
  if (item.partyId) return `/parties/${item.partyId}`
  return null
}
