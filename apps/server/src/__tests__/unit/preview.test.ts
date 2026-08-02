import { describe, it, expect } from 'vitest'
import { injectPreviewMetadata, renderPreviewHeadTags } from '../../preview/injectHtml'
import {
  campaignToPreviewMetadata,
  postToPreviewMetadata,
} from '../../preview/adapters'
import { shouldServeSpaHtml } from '../../preview/spaHtml'
import { isPreviewableSpaPath } from '../../preview/resolvePreview'
import { isKnownSpaDocumentPath, legacyCampaignId, legacyRootHandle, staticVoteRedirect } from '../../preview/registerPreview'

describe('preview adapters', () => {
  const origins = { webOrigin: 'https://app.example', apiOrigin: 'https://api.example' }

  it('builds campaign metadata for ACTIVE campaigns', () => {
    const meta = campaignToPreviewMetadata(
      {
        publicName: 'Alice',
        slogan: 'Hope',
        statement: null,
        portraitMediaUrl: '/media/p1/content',
        status: 'ACTIVE',
      },
      'https://app.example/campaigns/c1',
      origins,
    )
    expect(meta?.title).toBe('Alice for President')
    expect(meta?.imageUrl).toBe('https://api.example/media/p1/content')
    expect(meta?.type).toBe('website')
  })

  it('returns null for draft campaigns', () => {
    expect(
      campaignToPreviewMetadata(
        { publicName: 'Alice', status: 'DRAFT' },
        'https://app.example/campaigns/c1',
        origins,
      ),
    ).toBeNull()
  })

  it('never uses video URL for post image', () => {
    const meta = postToPreviewMetadata(
      {
        format: 'SHORT',
        body: 'Watch this',
        visibility: 'PUBLIC',
        moderationState: 'CLEAN',
        author: { displayName: 'Bob' },
        media: [
          {
            kind: 'VIDEO',
            url: '/media/v1/content',
            thumbnailUrl: '/media/v1/thumb.jpg',
            status: 'READY',
            moderationState: 'CLEAN',
          },
        ],
      },
      'https://app.example/posts/p1',
      origins,
    )
    expect(meta?.imageUrl).toBe('https://api.example/media/v1/thumb.jpg')
    expect(meta?.imageUrl).not.toContain('/media/v1/content')
  })

  it('returns null for private posts', () => {
    expect(
      postToPreviewMetadata(
        {
          format: 'SHORT',
          body: 'secret',
          visibility: 'AUTHENTICATED',
          moderationState: 'CLEAN',
          author: { displayName: 'Bob' },
          media: [],
        },
        'https://app.example/posts/p1',
        origins,
      ),
    ).toBeNull()
  })
})

describe('injectPreviewMetadata', () => {
  it('injects title og and twitter tags', () => {
    const html = `<!doctype html><html><head><title>Old</title><meta name="description" content="old" /></head><body></body></html>`
    const out = injectPreviewMetadata(html, {
      title: 'Alice for President',
      description: 'Hope',
      imageUrl: 'https://api.example/og.png',
      canonicalUrl: 'https://app.example/campaigns/1',
      type: 'website',
    })
    expect(out).toContain('<title>Alice for President</title>')
    expect(out).toContain('property="og:image"')
    expect(out).toContain('name="twitter:card"')
    expect(out).toContain('summary_large_image')
    expect(out).not.toContain('>Old<')
  })

  it('adds noindex when requested', () => {
    const tags = renderPreviewHeadTags({
      title: 'Run For President',
      description: 'x',
      imageUrl: 'https://app.example/og-default.png',
      canonicalUrl: 'https://app.example/posts/x',
      type: 'website',
      noindex: true,
    })
    expect(tags).toContain('noindex')
  })
})

describe('shouldServeSpaHtml', () => {
  it('serves HTML for navigations and crawlers, not JSON clients', () => {
    expect(
      shouldServeSpaHtml({
        method: 'GET',
        headers: { 'sec-fetch-mode': 'navigate' },
      } as any),
    ).toBe(true)
    expect(
      shouldServeSpaHtml({
        method: 'GET',
        headers: { 'user-agent': 'facebookexternalhit/1.1' },
      } as any),
    ).toBe(true)
    expect(
      shouldServeSpaHtml({
        method: 'GET',
        headers: { accept: 'application/json' },
      } as any),
    ).toBe(false)
    expect(
      shouldServeSpaHtml({
        method: 'GET',
        headers: { accept: '*/*', 'sec-fetch-mode': 'cors' },
      } as any),
    ).toBe(false)
  })
})

describe('candidate preview paths', () => {
  it('recognizes the canonical handle route and legacy campaign resolver', () => {
    expect(isPreviewableSpaPath('/candidates/alice')).toBe(true)
    expect(isPreviewableSpaPath('/campaigns/campaign-id')).toBe(true)
    expect(isPreviewableSpaPath('/alice')).toBe(false)
  })

  it('only treats non-reserved root segments as possible legacy handles', () => {
    expect(legacyRootHandle('/alice-for-office')).toBe('alice-for-office')
    expect(legacyRootHandle('/vote')).toBeNull()
    expect(legacyRootHandle('/results')).toBeNull()
    expect(legacyRootHandle('/discover')).toBeNull()
    expect(legacyRootHandle('/not/a/root')).toBeNull()
  })

  it('recognizes only the legacy campaign-id document route', () => {
    expect(legacyCampaignId('/campaigns/campaign-id')).toBe('campaign-id')
    expect(legacyCampaignId('/campaigns/campaign-id/posts')).toBeNull()
    expect(legacyCampaignId('/candidates/alice')).toBeNull()
  })

  it('distinguishes real SPA routes from unknown document paths', () => {
    expect(isKnownSpaDocumentPath('/vote/elections/categories/music')).toBe(true)
    expect(isKnownSpaDocumentPath('/contests/contest-id/manage')).toBe(true)
    expect(isKnownSpaDocumentPath('/candidates/alice')).toBe(true)
    expect(isKnownSpaDocumentPath('/definitely-not-a-route/extra')).toBe(false)
    expect(isKnownSpaDocumentPath('/not-a-real-section')).toBe(false)
  })

  it('recognizes canonical vote routes and resolves static compatibility aliases', () => {
    expect(isKnownSpaDocumentPath('/community-votes/choice-id')).toBe(true)
    expect(isKnownSpaDocumentPath('/elections/president/term-id')).toBe(true)
    expect(isKnownSpaDocumentPath('/results')).toBe(true)
    expect(staticVoteRedirect('/contests', '/contests')).toBe('/elections')
    expect(staticVoteRedirect('/contests/new', '/contests/new?kind=AWARD')).toBe('/community-votes/new?kind=AWARD')
    expect(staticVoteRedirect('/vote/polls', '/vote/polls')).toBe('/polls')
  })
})
