import { brandFallbackImage, truncate } from './defaults'
import type { PreviewMetadata } from './types'

type Origins = { webOrigin: string; apiOrigin: string }

function abs(apiOrigin: string, url: string | null | undefined, fallback: string): string {
  if (!url) return fallback
  if (/^https?:\/\//i.test(url)) return url
  const base = apiOrigin.replace(/\/$/, '')
  return url.startsWith('/') ? `${base}${url}` : `${base}/${url}`
}

export function campaignToPreviewMetadata(
  campaign: {
    publicName: string
    slogan?: string | null
    statement?: string | null
    portraitMediaUrl?: string | null
    status: string
  },
  canonicalUrl: string,
  origins: Origins,
): PreviewMetadata | null {
  if (campaign.status !== 'ACTIVE') return null
  const fallback = brandFallbackImage(origins.webOrigin)
  return {
    title: `${campaign.publicName} for President`,
    description:
      truncate(campaign.slogan) ||
      truncate(campaign.statement) ||
      `${campaign.publicName} is running for President on Run For President.`,
    imageUrl: abs(origins.apiOrigin, campaign.portraitMediaUrl, fallback),
    canonicalUrl,
    type: 'website',
  }
}

export function partyToPreviewMetadata(
  party: {
    name: string
    platformStatement?: string | null
    status: string
    leaderPortraitUrl?: string | null
  },
  canonicalUrl: string,
  origins: Origins,
): PreviewMetadata | null {
  if (party.status !== 'ACTIVE') return null
  const fallback = brandFallbackImage(origins.webOrigin)
  return {
    title: `${party.name} · Party`,
    description: truncate(party.platformStatement) || `${party.name} on Run For President.`,
    imageUrl: abs(origins.apiOrigin, party.leaderPortraitUrl, fallback),
    canonicalUrl,
    type: 'website',
  }
}

export function pollToPreviewMetadata(
  poll: {
    purpose?: string | null
    questions?: Array<{ order?: number; wording?: string; question?: { wording?: string } }>
  },
  canonicalUrl: string,
  origins: Origins,
): PreviewMetadata {
  const sorted = [...(poll.questions ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const first = sorted[0]
  const firstQuestion = first?.question?.wording ?? first?.wording
  return {
    title: truncate(poll.purpose, 80) || 'Poll · Run For President',
    description: truncate(firstQuestion) || 'Take this poll on Run For President.',
    imageUrl: brandFallbackImage(origins.webOrigin),
    canonicalUrl,
    type: 'website',
  }
}

export function debateToPreviewMetadata(
  debate: {
    participants?: Array<{ publicName?: string | null; status?: string }>
    portraitUrl?: string | null
  },
  canonicalUrl: string,
  origins: Origins,
): PreviewMetadata {
  const names = (debate.participants ?? [])
    .map((p) => p.publicName)
    .filter((n): n is string => Boolean(n))
  const title =
    names.length >= 2
      ? `${names.slice(0, 3).join(' vs ')} · Debate`
      : names[0]
        ? `${names[0]} · Debate`
        : 'Debate · Run For President'
  return {
    title: truncate(title, 100),
    description: 'Live and archived debates on Run For President.',
    imageUrl: abs(origins.apiOrigin, debate.portraitUrl, brandFallbackImage(origins.webOrigin)),
    canonicalUrl,
    type: 'website',
  }
}

export function postToPreviewMetadata(
  post: {
    format: string
    title?: string | null
    body?: string | null
    visibility: string
    moderationState: string
    author?: { displayName?: string | null; avatarUrl?: string | null }
    media?: Array<{
      kind?: string
      url?: string | null
      thumbnailUrl?: string | null
      status?: string
      moderationState?: string
    }>
  },
  canonicalUrl: string,
  origins: Origins,
): PreviewMetadata | null {
  if (post.visibility !== 'PUBLIC') return null
  if (post.moderationState === 'REMOVED' || post.moderationState === 'UNDER_REVIEW') return null

  const fallback = brandFallbackImage(origins.webOrigin)
  const author = post.author?.displayName?.trim() || 'A candidate'
  const bodyExcerpt = truncate(post.body)
  const readyMedia = (post.media ?? []).filter(
    (m) => m.status === 'READY' && m.moderationState !== 'REMOVED',
  )
  const imageMedia = readyMedia.find((m) => m.kind === 'IMAGE')
  const videoMedia = readyMedia.find((m) => m.kind === 'VIDEO')
  const anyThumb = readyMedia.find((m) => m.thumbnailUrl)?.thumbnailUrl

  let imageUrl = fallback
  if (imageMedia?.url) {
    imageUrl = abs(origins.apiOrigin, imageMedia.url, fallback)
  } else if (videoMedia) {
    // Never use the video URL — poster/thumbnail only.
    imageUrl = abs(origins.apiOrigin, videoMedia.thumbnailUrl ?? anyThumb, fallback)
  } else if (anyThumb) {
    imageUrl = abs(origins.apiOrigin, anyThumb, fallback)
  } else if (post.author?.avatarUrl) {
    imageUrl = abs(origins.apiOrigin, post.author.avatarUrl, fallback)
  }

  if (post.format === 'STORY') {
    return {
      title: truncate(post.title, 100) || `${author} · Story`,
      description: bodyExcerpt || `A story from ${author} on Run For President.`,
      imageUrl,
      canonicalUrl,
      type: 'article',
    }
  }

  if (imageMedia) {
    return {
      title: `${author} · Photo`,
      description: bodyExcerpt || `A photo from ${author} on Run For President.`,
      imageUrl,
      canonicalUrl,
      type: 'website',
    }
  }
  if (videoMedia) {
    return {
      title: `${author} · Video`,
      description: bodyExcerpt || `A video from ${author} on Run For President.`,
      imageUrl,
      canonicalUrl,
      type: 'website',
    }
  }
  return {
    title: `${author} · Post`,
    description: bodyExcerpt || `A post from ${author} on Run For President.`,
    imageUrl,
    canonicalUrl,
    type: 'website',
  }
}
