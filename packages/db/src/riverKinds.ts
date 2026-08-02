/** Canonical River card kinds — shared by live emits, worker, and seed. */
export const RIVER_RENDER_KIND = {
  postShort: 'post_short',
  postStory: 'post_story',
  campaignLaunched: 'campaign_launched',
  partyCreated: 'party_created',
  poll: 'poll',
  debate: 'debate',
  contest: 'contest',
} as const

export type RiverRenderKind = (typeof RIVER_RENDER_KIND)[keyof typeof RIVER_RENDER_KIND]

export function postRenderKind(format: 'SHORT' | 'STORY' | string): string {
  if (format === 'STORY') return RIVER_RENDER_KIND.postStory
  return RIVER_RENDER_KIND.postShort
}

export const RIVER_CONSUMER = 'RIVER'
export const RIVER_MAX_ATTEMPTS = 5
