import type { RouteId } from './routeManifest'

export type LegacyRedirect = {
  from: string
  to: RouteId | { election: RouteId; communityVote: RouteId }
  status: 308
  removeAfter?: string
  resolution?: 'known-campaign' | 'contest-kind'
}

/**
 * Compatibility aliases only. Canonical link generation must never read this
 * registry. The hosting layer may mirror entries that do not require lookup.
 */
export const LEGACY_REDIRECTS: readonly LegacyRedirect[] = [
  { from: '/campaigns/:campaignId', to: 'discover.candidate', status: 308, resolution: 'known-campaign' },
  { from: '/:handle', to: 'discover.candidate', status: 308, resolution: 'known-campaign' },
  { from: '/contests', to: 'vote.elections', status: 308 },
  { from: '/contests/new', to: { election: 'vote.election.create', communityVote: 'vote.community.create' }, status: 308, resolution: 'contest-kind' },
  { from: '/contests/inbox', to: 'inbox.invitations', status: 308 },
  { from: '/contests/invitations', to: 'inbox.invitations', status: 308 },
  { from: '/contests/mine', to: 'me.elections', status: 308 },
  { from: '/contests/:contestId/manage', to: { election: 'vote.election.manage', communityVote: 'vote.community.manage' }, status: 308, resolution: 'contest-kind' },
  { from: '/contests/:contestId', to: { election: 'vote.election.record', communityVote: 'vote.community.record' }, status: 308, resolution: 'contest-kind' },
  { from: '/vote/polls', to: 'vote.polls', status: 308 },
  { from: '/vote/elections/categories/:categorySlug', to: 'vote.election.category', status: 308 },
]
