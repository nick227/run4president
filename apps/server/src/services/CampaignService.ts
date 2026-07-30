import { db, RIVER_RENDER_KIND } from '@project/db'
import { decodeCursor, encodeCursor, normalizeLimit } from '../lib/pagination'
import { POST_INCLUDE, toPost } from './PostService'
import { appendRiverDomainEvent } from './DomainEventService'

function toSummary(c: any) {
  return {
    id: c.id,
    handle: c.handle,
    publicName: c.publicName,
    slogan: c.slogan,
    location: c.location,
    status: c.status,
    verificationStatus: c.verificationStatus,
    currentPartyId: c.currentPartyId,
    portraitMediaUrl: c.portraitMedia?.url ?? null,
  }
}

function toFull(c: any) {
  return {
    ...toSummary(c),
    ownerId: c.ownerId,
    statement: c.statement,
    introVideoMediaUrl: c.introVideoMedia?.url ?? null,
    launchedAt: c.launchedAt,
    suspendedAt: c.suspendedAt,
    withdrawnAt: c.withdrawnAt,
    version: c.version,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }
}

const includeMedia = { portraitMedia: true, introVideoMedia: true }
const RESERVED_PROFILE_HANDLES = new Set([
  'admin',
  'auth',
  'campaigns',
  'capture',
  'compose',
  'debates',
  'elections',
  'health',
  'login',
  'onboarding',
  'pages',
  'polls',
  'posts',
  'profiles',
  'register',
  'settings',
  'stories',
])

/** Internal URL slug from a display name. Not a user-facing field. */
function slugifyHandle(name: string): string {
  let slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  if (slug.length < 3) slug = `user-${slug}`.replace(/-+$/g, '').slice(0, 40)
  if (slug.length < 3) slug = 'user'
  return slug
}

/** Parse `questionCode:choice` query values into structured filters. */
function parseAnswerFilters(raw: unknown): Array<{ code: string; choice: string }> {
  const values = !raw ? [] : Array.isArray(raw) ? raw : [raw]
  const out: Array<{ code: string; choice: string }> = []
  for (const value of values) {
    if (typeof value !== 'string') continue
    const sep = value.indexOf(':')
    if (sep <= 0 || sep === value.length - 1) continue
    out.push({ code: value.slice(0, sep), choice: value.slice(sep + 1) })
  }
  return out
}

function asBoolean(value: unknown): boolean {
  return value === true || value === 'true' || value === '1'
}

export class CampaignService {
  async list(opts: {
    cursor?: string
    limit?: number
    q?: string
    status?: string
    partyId?: string
    independent?: boolean | string
    answer?: string | string[]
  }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)
    const answerFilters = parseAnswerFilters(opts.answer)

    // partyId wins over independent — a specific party is more precise.
    const partyFilter = opts.partyId
      ? { currentPartyId: opts.partyId }
      : asBoolean(opts.independent)
        ? { currentPartyId: null }
        : {}

    // Each direction answer requires a completed political-direction response
    // from the campaign owner with that current choice. AND across answers so
    // multi-chip filters narrow rather than union.
    const directionFilters = answerFilters.map(({ code, choice }) => ({
      owner: {
        pollResponses: {
          some: {
            status: 'COMPLETED' as const,
            poll: { slug: 'political-direction' },
            answers: {
              some: {
                isCurrent: true,
                valueJson: { path: ['choice'], equals: choice },
                pollQuestion: { questionVersion: { code } },
              },
            },
          },
        },
      },
    }))

    const campaigns = await db.campaign.findMany({
      where: {
        AND: [
          ...(opts.status ? [{ status: opts.status as any }] : []),
          ...(Object.keys(partyFilter).length ? [partyFilter] : []),
          ...directionFilters,
          ...(opts.q
            ? [{
                OR: [
                  { publicName: { contains: opts.q, mode: 'insensitive' as const } },
                  { handle: { contains: opts.q, mode: 'insensitive' as const } },
                ],
              }]
            : []),
          ...(cursor
            ? [{
                OR: [
                  { createdAt: { lt: new Date(cursor.createdAt) } },
                  { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
                ],
              }]
            : []),
        ],
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: includeMedia,
    })

    const hasMore = campaigns.length > limit
    const items = hasMore ? campaigns.slice(0, limit) : campaigns
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toSummary), meta: { hasMore, nextCursor } }
  }

  async get(campaignId: string) {
    const campaign = await db.campaign.findUnique({ where: { id: campaignId }, include: includeMedia })
    if (!campaign) throw { statusCode: 404, message: 'Campaign not found' }
    return toFull(campaign)
  }

  async getByHandle(handle: string) {
    const campaign = await db.campaign.findUnique({
      where: { handle: handle.toLowerCase() },
      include: includeMedia,
    })
    if (!campaign) throw { statusCode: 404, message: 'Campaign not found' }
    return toFull(campaign)
  }

  async create(ownerId: string, input: { publicName: string; handle?: string; location?: string }) {
    const requestedBase = (input.handle?.trim().toLowerCase() || slugifyHandle(input.publicName)).slice(0, 40)
    const base = RESERVED_PROFILE_HANDLES.has(requestedBase) ? `user-${requestedBase}`.slice(0, 40) : requestedBase
    for (let n = 0; n < 100; n++) {
      const handle = n === 0 ? base : `${base.slice(0, 36)}-${n + 1}`
      try {
        const campaign = await db.campaign.create({
          data: {
            ownerId,
            handle,
            publicName: input.publicName,
            location: input.location,
          },
          include: includeMedia,
        })
        return toFull(campaign)
      } catch (err: any) {
        if (err?.code !== 'P2002') throw err
        const target = err.meta?.target
        const fields = Array.isArray(target) ? target : typeof target === 'string' ? [target] : []
        if (fields.includes('ownerId')) {
          throw { statusCode: 409, message: 'You already have a campaign', code: 'CONFLICT' }
        }
        // Handle collision — try next suffix. Vanity/custom URLs are settings later.
      }
    }
    throw { statusCode: 409, message: 'Could not allocate a unique campaign URL', code: 'CONFLICT' }
  }

  async update(
    campaignId: string,
    userId: string,
    input: {
      version: number
      publicName?: string
      statement?: string
      slogan?: string
      location?: string
      portraitMediaId?: string | null
      introVideoMediaId?: string | null
      currentPartyId?: string | null
    },
  ) {
    await this._assertOwner(campaignId, userId)

    const { version, currentPartyId, ...fields } = input
    const partyProvided = Object.prototype.hasOwnProperty.call(input, 'currentPartyId')

    if (partyProvided && currentPartyId) {
      const party = await db.party.findUnique({ where: { id: currentPartyId }, select: { id: true, status: true } })
      if (!party) throw { statusCode: 404, message: 'Party not found' }
      if (party.status !== 'ACTIVE') throw { statusCode: 409, message: 'Party is not accepting affiliations' }
    }

    await db.$transaction(async (tx) => {
      const current = await tx.campaign.findUnique({
        where: { id: campaignId },
        select: { currentPartyId: true, ownerId: true, version: true },
      })
      if (!current || current.version !== version) {
        throw { statusCode: 409, message: 'Campaign was modified by another request — refetch and retry' }
      }

      const result = await tx.campaign.updateMany({
        where: { id: campaignId, version },
        data: {
          ...fields,
          ...(partyProvided ? { currentPartyId: currentPartyId ?? null } : {}),
          version: { increment: 1 },
        },
      })
      if (result.count === 0) {
        throw { statusCode: 409, message: 'Campaign was modified by another request — refetch and retry' }
      }

      if (!partyProvided || current.currentPartyId === (currentPartyId ?? null)) return

      const now = new Date()
      await tx.partyAffiliationHistory.updateMany({
        where: { campaignId, endAt: null },
        data: { endAt: now },
      })

      if (currentPartyId) {
        await tx.partyAffiliationHistory.create({
          data: { campaignId, partyId: currentPartyId, startAt: now },
        })
        const membership = await tx.partyMembership.findFirst({
          where: { partyId: currentPartyId, userId: current.ownerId, status: 'ACTIVE' },
        })
        if (!membership) {
          await tx.partyMembership.create({
            data: {
              partyId: currentPartyId,
              userId: current.ownerId,
              role: 'MEMBER',
              status: 'ACTIVE',
              joinedAt: now,
            },
          })
        }
      }
    })

    return this.get(campaignId)
  }

  async launch(campaignId: string, userId: string) {
    await this._assertOwner(campaignId, userId)
    const campaign = await db.$transaction(async (tx) => {
      const result = await tx.campaign.updateMany({
        where: { id: campaignId, status: 'DRAFT' },
        data: { status: 'ACTIVE', launchedAt: new Date(), version: { increment: 1 } },
      })
      if (result.count === 0) throw { statusCode: 409, message: 'Only a draft campaign can be launched' }
      const launched = await tx.campaign.findUniqueOrThrow({
        where: { id: campaignId },
        include: includeMedia,
      })
      await appendRiverDomainEvent(tx, {
        eventType: 'CampaignLaunched',
        entityType: 'Campaign',
        entityId: launched.id,
        entityVersion: launched.version,
        river: {
          dedupeKey: `campaign:${launched.id}:launched`,
          sourceEntityType: 'Campaign',
          creatorType: 'CAMPAIGN',
          creatorCampaignId: launched.id,
          partyId: launched.currentPartyId,
          publishedAt: launched.launchedAt!.toISOString(),
          visibility: 'PUBLIC',
          renderKind: RIVER_RENDER_KIND.campaignLaunched,
          renderPayload: {
            creatorDisplayName: launched.publicName,
            creatorAvatarUrl: launched.portraitMedia?.url ?? null,
            title: `${launched.publicName} joined the presidential race`,
            excerpt: launched.slogan ?? launched.statement,
          },
        },
      })
      return launched
    })
    return toFull(campaign)
  }

  async suspend(campaignId: string, userId: string) {
    await this._assertOwner(campaignId, userId)
    const result = await db.campaign.updateMany({
      where: { id: campaignId, status: 'ACTIVE' },
      data: { status: 'SUSPENDED_OWNER', suspendedAt: new Date(), version: { increment: 1 } },
    })
    if (result.count === 0) throw { statusCode: 409, message: 'Only an active campaign can be suspended' }
    return this.get(campaignId)
  }

  async resume(campaignId: string, userId: string) {
    await this._assertOwner(campaignId, userId)
    const result = await db.campaign.updateMany({
      where: { id: campaignId, status: 'SUSPENDED_OWNER' },
      data: { status: 'ACTIVE', suspendedAt: null, version: { increment: 1 } },
    })
    if (result.count === 0) throw { statusCode: 409, message: 'Only an owner-suspended campaign can be resumed' }
    return this.get(campaignId)
  }

  async withdraw(campaignId: string, userId: string) {
    await this._assertOwner(campaignId, userId)
    const result = await db.campaign.updateMany({
      where: { id: campaignId, status: { in: ['ACTIVE', 'SUSPENDED_OWNER'] } },
      data: { status: 'WITHDRAWN', withdrawnAt: new Date(), version: { increment: 1 } },
    })
    if (result.count === 0) throw { statusCode: 409, message: 'Campaign cannot be withdrawn from its current state' }
    return this.get(campaignId)
  }

  async listPosts(campaignId: string, opts: { cursor?: string; limit?: number }) {
    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const posts = await db.post.findMany({
      where: {
        campaignId,
        deletedAt: null,
        format: { not: 'PAGE' },
        visibility: 'PUBLIC',
        moderationState: { in: ['CLEAN', 'FLAGGED'] },
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: new Date(cursor.createdAt) } },
                { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: POST_INCLUDE,
    })

    const hasMore = posts.length > limit
    const items = hasMore ? posts.slice(0, limit) : posts
    const last = items[items.length - 1]
    const nextCursor = hasMore && last ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id }) : null

    return { data: items.map(toPost), meta: { hasMore, nextCursor } }
  }

  // How this candidate answered various polls — 02_PRODUCT_REQUIREMENTS.md
  // treats this as a primary way to learn about a candidate. Only
  // COMPLETED responses to PUBLIC-identityDisclosure, PUBLIC/AUTHENTICATED-
  // visibility polls are ever returned: PollResponse always stores
  // respondentId server-side regardless of disclosure level (05_DOMAIN_MODEL.md
  // "PollIdentityDisclosure" — that's confidential, not anonymous), but
  // publicly attributing an answer to this specific person on their own
  // profile is only honest when the poll's own disclosure model promised
  // that. PRIVATE_TO_PLATFORM/PSEUDONYMOUS responses exist in the same
  // table and are deliberately excluded here.
  async listPollResponses(campaignId: string, opts: { cursor?: string; limit?: number }) {
    const campaign = await db.campaign.findUnique({ where: { id: campaignId }, select: { ownerId: true } })
    if (!campaign) throw { statusCode: 404, message: 'Campaign not found' }

    const limit = normalizeLimit(opts.limit)
    const cursor = decodeCursor(opts.cursor)

    const responses = await db.pollResponse.findMany({
      where: {
        respondentId: campaign.ownerId,
        status: 'COMPLETED',
        poll: {
          identityDisclosure: 'PUBLIC',
          visibility: { in: ['PUBLIC', 'AUTHENTICATED'] },
        },
        ...(cursor
          ? {
              OR: [
                { completedAt: { lt: new Date(cursor.createdAt) } },
                { completedAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ completedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: {
        poll: { select: { purpose: true, ownerType: true, slug: true } },
        answers: {
          where: { isCurrent: true },
          include: { pollQuestion: { include: { questionVersion: true } } },
        },
      },
    })

    const hasMore = responses.length > limit
    const items = hasMore ? responses.slice(0, limit) : responses
    const last = items[items.length - 1]
    const nextCursor =
      hasMore && last?.completedAt ? encodeCursor({ createdAt: last.completedAt.toISOString(), id: last.id }) : null

    return {
      data: items.map((r) => ({
        pollId: r.pollId,
        pollSlug: r.poll.slug ?? null,
        pollPurpose: r.poll.purpose,
        pollOwnerType: r.poll.ownerType,
        completedAt: r.completedAt,
        answers: r.answers.map((a) => {
          const q = a.pollQuestion.questionVersion
          const optionsRaw = q?.optionsJson
          const options = Array.isArray(optionsRaw)
            ? optionsRaw.flatMap((item) => {
                if (!item || typeof item !== 'object' || Array.isArray(item)) return []
                const o = item as { value?: unknown; label?: unknown }
                return [
                  {
                    value: String(o.value ?? ''),
                    label: String(o.label ?? o.value ?? ''),
                  },
                ]
              })
            : null
          return {
            pollQuestionId: a.pollQuestionId,
            wording: q?.wording ?? null,
            answerType: q?.answerType ?? null,
            options,
            valueJson: a.valueJson,
          }
        }),
      })),
      meta: { hasMore, nextCursor },
    }
  }

  // Readable summary with links to evidence, not a raw audit log — see
  // 03_UX_PAGE_AND_FLOW_INVENTORY.md "Transparency record". Parties,
  // endorsements and debates modules aren't implemented yet (later phases),
  // so those arrays are real queries against real tables that simply have
  // no rows to return until those write paths exist — not stubs.
  async getTransparencyRecord(campaignId: string) {
    const campaign = await db.campaign.findUnique({ where: { id: campaignId } })
    if (!campaign) throw { statusCode: 404, message: 'Campaign not found' }

    const [affiliationHistory, endorsements, completedResponses, debateParticipants, rankingSnapshots] =
      await Promise.all([
        db.partyAffiliationHistory.findMany({ where: { campaignId }, orderBy: { startAt: 'desc' } }),
        db.endorsement.findMany({ where: { campaignId, revokedAt: null }, select: { id: true } }),
        db.pollResponse.findMany({
          where: { respondentId: campaign.ownerId, status: 'COMPLETED' },
          select: { pollId: true },
          distinct: ['pollId'],
        }),
        db.debateParticipant.findMany({ where: { campaignId }, select: { debateId: true } }),
        db.rankingSnapshot.findMany({
          where: { campaignId, windowType: { in: ['DAY', 'MONTH', 'YEAR', 'ALL_TIME'] } },
          orderBy: { createdAt: 'desc' },
        }),
      ])

    const rankingByWindow: Record<string, any> = {}
    for (const snap of rankingSnapshots) {
      if (!rankingByWindow[snap.windowType]) rankingByWindow[snap.windowType] = snap
    }
    const rankingSummary =
      Object.keys(rankingByWindow).length === 0
        ? null
        : {
            day: rankingByWindow.DAY ?? null,
            month: rankingByWindow.MONTH ?? null,
            year: rankingByWindow.YEAR ?? null,
            allTime: rankingByWindow.ALL_TIME ?? null,
          }

    return {
      campaignId,
      partyAffiliationHistory: affiliationHistory.map((h) => ({ partyId: h.partyId, startAt: h.startAt, endAt: h.endAt })),
      endorsementIds: endorsements.map((e) => e.id),
      completedPollIds: completedResponses.map((r) => r.pollId),
      debateIds: debateParticipants.map((p) => p.debateId),
      rankingSummary,
      generatedAt: new Date(),
    }
  }

  private async _assertOwner(campaignId: string, userId: string) {
    const campaign = await db.campaign.findUnique({ where: { id: campaignId }, select: { ownerId: true } })
    if (!campaign) throw { statusCode: 404, message: 'Campaign not found' }
    if (campaign.ownerId !== userId) throw { statusCode: 403, message: 'Not the campaign owner' }
  }
}
