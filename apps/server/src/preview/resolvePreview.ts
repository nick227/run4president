import { CampaignService } from '../services/CampaignService'
import { PartyService } from '../services/PartyService'
import { PollService } from '../services/PollService'
import { DebateService } from '../services/DebateService'
import { PostService } from '../services/PostService'
import {
  campaignToPreviewMetadata,
  debateToPreviewMetadata,
  partyToPreviewMetadata,
  pollToPreviewMetadata,
  postToPreviewMetadata,
} from './adapters'
import { absoluteUrl, genericUnavailablePreview, homePreview } from './defaults'
import type { PreviewResolveResult } from './types'

const campaignService = new CampaignService()
const partyService = new PartyService()
const pollService = new PollService()
const debateService = new DebateService()
const postService = new PostService()

export type PreviewOrigins = {
  webOrigin: string
  apiOrigin: string
}

const ENTITY_PATH =
  /^\/(candidates|campaigns|parties|polls|debates|posts)\/([^/]+)\/?$/

function unavailable(webOrigin: string, path: string): PreviewResolveResult {
  return { meta: genericUnavailablePreview(webOrigin, path), status: 200 }
}

/**
 * Resolve Open Graph metadata for a public SPA path.
 * Private / missing / moderated entities return generic noindex metadata.
 */
export async function resolvePreview(
  rawPath: string,
  origins: PreviewOrigins,
): Promise<PreviewResolveResult> {
  const path = rawPath.split('?')[0]?.split('#')[0] || '/'
  const canonical = (p: string) => absoluteUrl(origins.webOrigin, p)!

  if (path === '/' || path === '') {
    return { meta: homePreview(origins.webOrigin), status: 200 }
  }

  const match = ENTITY_PATH.exec(path)
  if (!match) {
    return { meta: homePreview(origins.webOrigin), status: 200 }
  }

  const kind = match[1]!
  const id = match[2]!
  const pagePath = `/${kind}/${id}`

  try {
    if (kind === 'candidates' || kind === 'campaigns') {
      const campaign = kind === 'candidates'
        ? await campaignService.getByHandle(id)
        : await campaignService.get(id)
      const canonicalPath = `/candidates/${campaign.handle}`
      const meta = campaignToPreviewMetadata(campaign, canonical(canonicalPath), origins)
      return meta ? { meta, status: 200 } : unavailable(origins.webOrigin, pagePath)
    }

    if (kind === 'parties') {
      const party = await partyService.get(id)
      let leaderPortraitUrl: string | null = null
      if (party.leaderCampaignId) {
        try {
          const leader = await campaignService.get(party.leaderCampaignId)
          leaderPortraitUrl = leader.portraitMediaUrl ?? null
        } catch {
          leaderPortraitUrl = null
        }
      }
      const meta = partyToPreviewMetadata(
        { ...party, leaderPortraitUrl },
        canonical(pagePath),
        origins,
      )
      return meta ? { meta, status: 200 } : unavailable(origins.webOrigin, pagePath)
    }

    if (kind === 'polls') {
      const poll = await pollService.get(id)
      return {
        meta: pollToPreviewMetadata(poll, canonical(pagePath), origins),
        status: 200,
      }
    }

    if (kind === 'debates') {
      const debate = await debateService.getDebate(id)
      let portraitUrl: string | null = null
      const firstCampaignId = debate.participants?.find((p: { campaignId?: string }) => p.campaignId)
        ?.campaignId
      if (firstCampaignId) {
        try {
          const c = await campaignService.get(firstCampaignId)
          portraitUrl = c.portraitMediaUrl ?? null
        } catch {
          portraitUrl = null
        }
      }
      return {
        meta: debateToPreviewMetadata({ ...debate, portraitUrl }, canonical(pagePath), origins),
        status: 200,
      }
    }

    if (kind === 'posts') {
      const post = await postService.get(id)
      const meta = postToPreviewMetadata(post, canonical(pagePath), origins)
      return meta ? { meta, status: 200 } : unavailable(origins.webOrigin, pagePath)
    }
  } catch (err: any) {
    if (err?.statusCode === 404 || err?.statusCode === 403) {
      return unavailable(origins.webOrigin, pagePath)
    }
    throw err
  }

  return unavailable(origins.webOrigin, pagePath)
}

export function isPreviewableSpaPath(pathname: string): boolean {
  const path = pathname.split('?')[0]?.split('#')[0] || '/'
  if (path === '/' || path === '') return true
  return ENTITY_PATH.test(path)
}
