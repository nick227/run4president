import { db } from '../../src/client'

// No projection worker exists yet — materialize RiverItem rows from seeded
// entities so the River exercises every clickable source type and view variant.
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
      where: { status: { in: ['ACTIVE', 'CLOSED', 'ARCHIVED'] } },
      include: { pollQuestions: true },
    }),
    db.debate.findMany({
      where: { status: { in: ['SCHEDULED', 'ARCHIVED', 'LIVE', 'COMPLETED'] } },
      include: { participants: true },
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
    dedupeSuffix?: string
    topicIds?: string[]
  }) {
    const dedupeKey = opts.dedupeSuffix
      ? `${opts.sourceEntityType}:${opts.sourceEntityId}:${opts.dedupeSuffix}`
      : `${opts.sourceEntityType}:${opts.sourceEntityId}`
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
        dedupeKey,
        producingEventId: `seed:${dedupeKey}`,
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

  // --- Campaign launches ---
  for (const campaign of campaigns.filter((c) => c.status === 'ACTIVE' && c.launchedAt)) {
    await createItem({
      sourceEntityType: 'Campaign',
      sourceEntityId: campaign.id,
      creatorType: 'CAMPAIGN',
      creatorCampaignId: campaign.id,
      partyId: campaign.currentPartyId,
      publishedAt: campaign.launchedAt!,
      visibility: 'PUBLIC',
      renderKind: 'campaign.launched',
      renderPayload: {
        title: `${campaign.publicName} launched their campaign`,
        excerpt: campaign.slogan ?? campaign.statement?.slice(0, 160) ?? 'A new candidate entered the race.',
        creatorDisplayName: campaign.publicName,
        creatorAvatarUrl: campaign.portraitMedia?.thumbnailUrl ?? campaign.portraitMedia?.url ?? undefined,
        partyName: partyName(campaign.currentPartyId),
      },
    })
  }

  // --- Posts ---
  for (const post of posts) {
    const campaign = post.campaignId ? campaignById.get(post.campaignId) : null
    const media = mediaByPostId.get(post.id)
    if (post.format === 'PAGE') continue
    const title = post.title ?? post.body?.slice(0, 80) ?? 'Post'
    const affiliatedPartyId = campaign?.currentPartyId ?? null
    const categoryLink = post.postTopics.find(
      (link) => link.topic.parent?.slug === 'blog-categories',
    )
    const tags = post.postTopics
      .filter((link) => link.topic.parent?.slug !== 'blog-categories')
      .map((link) => ({ id: link.topic.id, slug: link.topic.slug, name: link.topic.name }))
    const thumbnail = post.thumbnailMedia ?? media

    await createItem({
      sourceEntityType: 'Post',
      sourceEntityId: post.id,
      creatorType: post.authorType,
      creatorCampaignId: post.campaignId,
      partyId: affiliatedPartyId,
      publishedAt: post.createdAt,
      visibility: post.visibility,
      renderKind: `post_${post.format.toLowerCase()}`,
      topicIds: post.postTopics.map((link) => link.topicId),
      renderPayload: {
        postFormat: post.format,
        title,
        excerpt: post.body && post.body.length > 80 ? post.body : undefined,
        creatorDisplayName: campaign?.publicName ?? 'Run For President',
        creatorAvatarUrl: campaign?.portraitMedia?.thumbnailUrl ?? campaign?.portraitMedia?.url ?? undefined,
        categoryId: categoryLink?.topic.id,
        categoryName: categoryLink?.topic.name,
        tags,
        thumbnailUrl: thumbnail?.thumbnailUrl ?? thumbnail?.url ?? undefined,
        mediaThumbnailUrl: thumbnail?.thumbnailUrl ?? thumbnail?.url ?? undefined,
        mediaUrl: thumbnail?.url ?? undefined,
        mediaKind: thumbnail?.kind === 'VIDEO' ? 'video' : thumbnail?.kind === 'IMAGE' ? 'image' : undefined,
        partyName: partyName(affiliatedPartyId),
      },
      moderationState: post.moderationState,
    })
  }

  // --- Polls ---
  for (const poll of polls) {
    const campaign = poll.ownerCampaignId ? campaignById.get(poll.ownerCampaignId) : null
    const party = poll.ownerPartyId ? partyById.get(poll.ownerPartyId) : null
    const qCount = poll.pollQuestions.length
    const isActive = poll.status === 'ACTIVE'
    const displayName =
      campaign?.publicName ?? party?.name ?? 'Run For President'

    await createItem({
      sourceEntityType: 'Poll',
      sourceEntityId: poll.id,
      creatorType: poll.ownerType === 'CAMPAIGN' ? 'CAMPAIGN' : 'SYSTEM',
      creatorCampaignId: poll.ownerCampaignId,
      partyId: poll.ownerPartyId ?? campaign?.currentPartyId ?? null,
      publishedAt: poll.createdAt,
      visibility: poll.visibility,
      renderKind: isActive ? 'poll.published' : `poll.${poll.status.toLowerCase()}`,
      renderPayload: {
        title: poll.purpose ?? 'New poll',
        excerpt: `${qCount} question${qCount === 1 ? '' : 's'} · ${poll.ownerType.toLowerCase()} poll · ${poll.status}`,
        creatorDisplayName: displayName,
        creatorAvatarUrl: campaign?.portraitMedia?.thumbnailUrl ?? campaign?.portraitMedia?.url ?? undefined,
        partyName: party?.name ?? partyName(campaign?.currentPartyId),
        questionCount: qCount,
        pollStatus: poll.status,
      },
    })
  }

  // --- Debates — participants are separate noun links, not baked into excerpt ---
  for (const debate of debates) {
    const participants = debate.participants
      .map((p) => {
        const c = campaignById.get(p.campaignId)
        return c ? { campaignId: c.id, publicName: c.publicName } : null
      })
      .filter((p): p is { campaignId: string; publicName: string } => Boolean(p))
    const archived = debate.status === 'ARCHIVED' || debate.status === 'COMPLETED'
    await createItem({
      sourceEntityType: 'Debate',
      sourceEntityId: debate.id,
      creatorType: 'SYSTEM',
      publishedAt: debate.createdAt,
      visibility: 'PUBLIC',
      renderKind: archived ? 'debate.archived' : debate.status === 'LIVE' ? 'debate.live' : 'debate.scheduled',
      renderPayload: {
        title: archived ? 'Debate archive available' : 'Upcoming debate scheduled',
        excerpt: `Format: ${debate.format.replaceAll('_', ' ')}`,
        creatorDisplayName: 'Run For President',
        participants,
        format: debate.format,
        status: debate.status,
      },
    })
  }

  // --- Parties ---
  for (const party of parties) {
    await createItem({
      sourceEntityType: 'Party',
      sourceEntityId: party.id,
      creatorType: 'SYSTEM',
      partyId: party.id,
      publishedAt: party.createdAt,
      visibility: 'PUBLIC',
      renderKind: 'party.update',
      renderPayload: {
        title: `${party.name} platform published`,
        excerpt: party.platformStatement?.slice(0, 200) ?? undefined,
        creatorDisplayName: party.name,
        partyName: party.name,
      },
    })
  }

  console.log(`  ✓ ${itemCount} river items`)
}
