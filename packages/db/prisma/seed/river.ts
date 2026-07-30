import { db, RIVER_RENDER_KIND, postRenderKind } from '../../src/client'

// Materialize RiverItem rows matching live worker projection shapes so seed
// and API-produced cards share the same renderKind / payload conventions.
export async function seedRiverItems() {
  const [posts, campaigns, parties, polls, debates, mediaLinks] = await Promise.all([
    db.post.findMany({
      where: { deletedAt: null },
      include: {
        thumbnailMedia: true,
        postTopics: { include: { topic: { include: { parent: true } } } },
      },
    }),
    db.campaign.findMany({ include: { portraitMedia: true } }),
    db.party.findMany(),
    db.poll.findMany({
      where: { status: { in: ['ACTIVE', 'CLOSED', 'ARCHIVED', 'SCHEDULED'] } },
      include: { pollQuestions: true },
    }),
    db.debate.findMany({
      where: { status: { in: ['SCHEDULED', 'ARCHIVED', 'LIVE', 'COMPLETED', 'INTERRUPTED', 'CANCELED'] } },
      include: { participants: true, topic: true },
    }),
    db.postMedia.findMany({ include: { media: true }, orderBy: { order: 'asc' } }),
  ])

  const campaignById = new Map(campaigns.map((c) => [c.id, c]))
  const partyById = new Map(parties.map((p) => [p.id, p]))
  const mediaByPostId = new Map<string, { url: string | null; thumbnailUrl: string | null; kind: string }>()
  for (const link of mediaLinks) {
    if (mediaByPostId.has(link.postId)) continue
    mediaByPostId.set(link.postId, {
      url: link.media.url,
      thumbnailUrl: link.media.thumbnailUrl,
      kind: link.media.kind,
    })
  }

  let itemCount = 0

  async function createItem(opts: {
    dedupeKey: string
    sourceEntityType: string
    sourceEntityId: string
    creatorType: 'CAMPAIGN' | 'SYSTEM'
    creatorCampaignId?: string | null
    partyId?: string | null
    publishedAt: Date
    visibility: string
    renderKind: string
    renderPayload: Record<string, unknown>
    moderationState?: string
    topicIds?: string[]
  }) {
    const item = await db.riverItem.create({
      data: {
        sourceEntityType: opts.sourceEntityType,
        sourceEntityId: opts.sourceEntityId,
        sourceEntityVersion: 1,
        creatorType: opts.creatorType,
        creatorCampaignId: opts.creatorCampaignId,
        partyId: opts.partyId,
        publishedAt: opts.publishedAt,
        visibility: opts.visibility as never,
        renderKind: opts.renderKind,
        renderPayloadJson: opts.renderPayload as never,
        moderationState: (opts.moderationState ?? 'CLEAN') as never,
        dedupeKey: opts.dedupeKey,
        producingEventId: `seed:${opts.dedupeKey}`,
      },
    })
    if (opts.topicIds?.length) {
      await db.riverItemTopic.createMany({
        data: [...new Set(opts.topicIds)].map((topicId) => ({ riverItemId: item.id, topicId })),
      })
    }
    itemCount++
  }

  function partyName(partyId: string | null | undefined): string | undefined {
    return partyId ? partyById.get(partyId)?.name : undefined
  }

  for (const campaign of campaigns.filter((c) => c.status === 'ACTIVE' && c.launchedAt)) {
    await createItem({
      dedupeKey: `campaign:${campaign.id}:launched`,
      sourceEntityType: 'Campaign',
      sourceEntityId: campaign.id,
      creatorType: 'CAMPAIGN',
      creatorCampaignId: campaign.id,
      partyId: campaign.currentPartyId,
      publishedAt: campaign.launchedAt!,
      visibility: 'PUBLIC',
      renderKind: RIVER_RENDER_KIND.campaignLaunched,
      renderPayload: {
        creatorDisplayName: campaign.publicName,
        creatorAvatarUrl: campaign.portraitMedia?.thumbnailUrl ?? campaign.portraitMedia?.url ?? null,
        title: `${campaign.publicName} joined the presidential race`,
        excerpt: campaign.slogan ?? campaign.statement,
        partyName: partyName(campaign.currentPartyId),
      },
    })
  }

  for (const post of posts) {
    if (post.format === 'PAGE') continue
    const campaign = post.campaignId ? campaignById.get(post.campaignId) : null
    const media = mediaByPostId.get(post.id)
    const title = post.title ?? (post.body && post.body.length > 220 ? `${post.body.slice(0, 217)}…` : post.body) ?? 'Post'
    const excerpt = post.body && post.body.length > 220 ? `${post.body.slice(0, 217)}…` : post.body
    const affiliatedPartyId = campaign?.currentPartyId ?? null
    const categoryLink = post.postTopics.find(
      (link) => link.topic.parent?.slug === 'blog-categories',
    )
    const tags = post.postTopics
      .filter((link) => link.topic.parent?.slug !== 'blog-categories')
      .map((link) => ({ id: link.topic.id, slug: link.topic.slug, name: link.topic.name }))
    const thumbnail = post.thumbnailMedia ?? media

    await createItem({
      dedupeKey: `post:${post.id}`,
      sourceEntityType: 'Post',
      sourceEntityId: post.id,
      creatorType: post.authorType,
      creatorCampaignId: post.campaignId,
      partyId: affiliatedPartyId,
      publishedAt: post.createdAt,
      visibility: post.visibility,
      renderKind: postRenderKind(post.format),
      topicIds: post.postTopics.map((link) => link.topicId),
      renderPayload: {
        postFormat: post.format,
        title,
        excerpt,
        creatorDisplayName: campaign?.publicName ?? 'Run For President',
        creatorAvatarUrl: campaign?.portraitMedia?.thumbnailUrl ?? campaign?.portraitMedia?.url ?? null,
        categoryId: categoryLink?.topic.id ?? null,
        categoryName: categoryLink?.topic.name ?? null,
        tags,
        thumbnailUrl: thumbnail?.thumbnailUrl ?? thumbnail?.url ?? null,
        mediaThumbnailUrl: thumbnail?.thumbnailUrl ?? thumbnail?.url ?? null,
        mediaUrl: thumbnail?.url ?? null,
        mediaKind: thumbnail?.kind === 'VIDEO' ? 'video' : thumbnail?.kind === 'IMAGE' ? 'image' : thumbnail?.kind?.toLowerCase() ?? null,
        partyName: partyName(affiliatedPartyId),
      },
      moderationState: post.moderationState,
    })
  }

  for (const poll of polls) {
    const campaign = poll.ownerCampaignId ? campaignById.get(poll.ownerCampaignId) : null
    const party = poll.ownerPartyId ? partyById.get(poll.ownerPartyId) : null
    const qCount = poll.pollQuestions.length
    const displayName =
      poll.ownerType === 'PLATFORM'
        ? 'Platform poll'
        : campaign?.publicName ?? party?.name ?? 'Run For President'

    await createItem({
      dedupeKey: `poll:${poll.id}`,
      sourceEntityType: 'Poll',
      sourceEntityId: poll.id,
      creatorType: poll.ownerCampaignId ? 'CAMPAIGN' : 'SYSTEM',
      creatorCampaignId: poll.ownerCampaignId,
      partyId: poll.ownerPartyId ?? campaign?.currentPartyId ?? null,
      publishedAt: poll.createdAt,
      visibility: poll.audience === 'AUTHENTICATED' ? 'AUTHENTICATED' : 'PUBLIC',
      renderKind: RIVER_RENDER_KIND.poll,
      renderPayload: {
        creatorDisplayName: displayName,
        creatorAvatarUrl: campaign?.portraitMedia?.thumbnailUrl ?? campaign?.portraitMedia?.url ?? null,
        title: poll.purpose ?? 'Community poll',
        excerpt: poll.description ?? `${qCount} poll question${qCount === 1 ? '' : 's'}`,
        thumbnailUrl: null,
        pollStatus: poll.status,
        startAt: poll.startAt?.toISOString() ?? null,
        endAt: poll.endAt?.toISOString() ?? null,
        partyName: party?.name ?? partyName(campaign?.currentPartyId),
        questionCount: qCount,
        allowRevision: poll.allowRevision === true,
        resultsVisible: false,
      },
    })
  }

  for (const debate of debates) {
    const participants = debate.participants
      .filter((p) => p.status !== 'REMOVED')
      .map((p) => {
        const c = campaignById.get(p.campaignId)
        if (!c) return null
        return { campaignId: c.id, publicName: c.publicName, status: p.status }
      })
      .filter((p): p is NonNullable<typeof p> => p !== null)
    const lifecycleState =
      debate.status === 'SCHEDULED' ? 'UPCOMING'
        : debate.status === 'LIVE' ? 'ACTIVE'
          : debate.status === 'INTERRUPTED' ? 'PAUSED'
            : debate.status === 'CANCELED' ? 'CANCELED'
              : 'PAST'
    const names = participants.map((p) => p.publicName).join(' vs ')
    const subject = debate.title || names || 'Debate'
    const title = lifecycleState === 'UPCOMING'
      ? `${subject} — scheduled`
      : lifecycleState === 'ACTIVE'
        ? `${subject} — live now`
        : lifecycleState === 'PAUSED'
          ? `${subject} — paused`
          : lifecycleState === 'CANCELED'
            ? `${subject} — canceled`
            : `${subject} — concluded`

    await createItem({
      dedupeKey: `debate:${debate.id}`,
      sourceEntityType: 'Debate',
      sourceEntityId: debate.id,
      creatorType: 'SYSTEM',
      publishedAt: debate.createdAt,
      visibility: debate.visibility === 'AUTHENTICATED' ? 'AUTHENTICATED' : 'PUBLIC',
      renderKind: RIVER_RENDER_KIND.debate,
      topicIds: debate.topicId ? [debate.topicId] : [],
      renderPayload: {
        schemaVersion: 1,
        lifecycleState,
        title,
        excerpt: debate.topic?.name ? `Topic: ${debate.topic.name}` : null,
        startsAt: debate.startAt?.toISOString() ?? null,
        endedAt: debate.endedAt?.toISOString() ?? null,
        creatorDisplayName: lifecycleState === 'ACTIVE'
          ? 'Live debate'
          : lifecycleState === 'UPCOMING'
            ? 'Upcoming debate'
            : 'Debate',
        debateStatus: debate.status,
        format: debate.format,
        topicId: debate.topicId,
        topicName: debate.topic?.name ?? null,
        participantCount: participants.length,
        participants,
      },
      moderationState: debate.moderationState === 'CLEAN' ? 'CLEAN' : 'REMOVED',
    })
  }

  for (const party of parties) {
    await createItem({
      dedupeKey: `party:${party.id}:created`,
      sourceEntityType: 'Party',
      sourceEntityId: party.id,
      creatorType: 'SYSTEM',
      partyId: party.id,
      publishedAt: party.createdAt,
      visibility: 'PUBLIC',
      renderKind: RIVER_RENDER_KIND.partyCreated,
      renderPayload: {
        creatorDisplayName: party.name,
        partyName: party.name,
        title: `${party.name} was formed`,
        excerpt: party.platformStatement,
      },
    })
  }

  console.log(`  ✓ ${itemCount} river items`)
}
