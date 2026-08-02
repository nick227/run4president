/** Canonical River renderKind values — keep in sync with packages/db/src/riverKinds.ts */
export const RIVER_RENDER_KIND = {
  postShort: 'post_short',
  postStory: 'post_story',
  campaignLaunched: 'campaign_launched',
  partyCreated: 'party_created',
  poll: 'poll',
  debate: 'debate',
  contest: 'contest',
} as const
