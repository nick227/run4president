export function canVoteForCampaign(opts: {
  voterId: string
  campaignOwnerId: string
  campaignActive: boolean
  eligible: boolean
}): boolean {
  if (!opts.campaignActive) return false
  if (opts.voterId === opts.campaignOwnerId) return false
  return opts.eligible
}
