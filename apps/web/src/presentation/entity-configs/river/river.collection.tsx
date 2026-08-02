import { Landmark, Image as ImageIcon, Clapperboard, Globe2 } from 'lucide-react'
import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import type { RiverItem } from '@/domain/entities/river-item/river-item.model'
import { RIVER_RENDER_KIND } from '@/domain/entities/river-item/river-item.kinds'
import {
  riverItemHref,
  riverItemTypeLabel,
  riverPartyHref,
} from '@/domain/entities/river-item/river-item.links'
import { formatRelativeTime } from '@/lib/formatRelativeTime'
import { Avatar } from '@/presentation/ui/layout/Avatar'
import { Badge } from '@/presentation/ui/layout/Badge'
import { Link } from 'react-router-dom'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { resolveMediaUrl } from '@/infrastructure/media/urls'
import { InlinePollCard } from '@/presentation/capabilities/polls/InlinePollCard'
import { PollResultsSummary } from '@/presentation/capabilities/polls/PollResultsSummary'
import { RiverLifecycleMeta } from '@/presentation/capabilities/river/RiverLifecycleMeta'
import { RiverEngagement } from '@/presentation/capabilities/river/RiverEngagement'
import { CampaignProfileLink } from '@/presentation/capabilities/campaign-noun/CampaignProfileLink'
import { CampaignNounLink } from '@/presentation/capabilities/campaign-noun/CampaignNounLink'

function payloadText(payload: Record<string, unknown>, key: string): string | null {
  const value = payload[key]
  return typeof value === 'string' ? value : null
}

type ContestResultPayload = {
  ballotsCast: number
  quorumMet: boolean
  tied: boolean
  winner: { label: string; voteCount: number } | null
}

function contestResult(payload: Record<string, unknown>): ContestResultPayload | null {
  const value = payload.result
  if (!value || typeof value !== 'object') return null
  const result = value as Record<string, unknown>
  const rawWinner = result.winner
  const winner = rawWinner && typeof rawWinner === 'object'
    && typeof (rawWinner as Record<string, unknown>).label === 'string'
    && typeof (rawWinner as Record<string, unknown>).voteCount === 'number'
    ? {
        label: (rawWinner as Record<string, unknown>).label as string,
        voteCount: (rawWinner as Record<string, unknown>).voteCount as number,
      }
    : null
  if (typeof result.ballotsCast !== 'number' || typeof result.quorumMet !== 'boolean' || typeof result.tied !== 'boolean') return null
  return { ballotsCast: result.ballotsCast, quorumMet: result.quorumMet, tied: result.tied, winner }
}

function ContestResultSummary({ result }: { result: ContestResultPayload }) {
  const outcome = !result.quorumMet
    ? 'No result — quorum was not met'
    : result.tied
      ? 'Result: tied'
      : result.winner
        ? `Winner: ${result.winner.label}`
        : 'Results finalized'
  return (
    <div className="rounded-md border border-border bg-muted/30 px-4 py-3">
      <p className="text-sm font-medium text-foreground">{outcome}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        {result.ballotsCast} {result.ballotsCast === 1 ? 'ballot' : 'ballots'} cast
        {result.winner ? ` · ${result.winner.voteCount} votes` : ''}
      </p>
    </div>
  )
}

type ParticipantRef = { campaignId: string; publicName: string }

function payloadParticipants(payload: Record<string, unknown>): ParticipantRef[] {
  const raw = payload.participants
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (p): p is ParticipantRef =>
      Boolean(p) &&
      typeof p === 'object' &&
      typeof (p as ParticipantRef).campaignId === 'string' &&
      typeof (p as ParticipantRef).publicName === 'string',
  )
}

function MediaThumb({ url, kind }: { url: string; kind?: string | null }) {
  if (kind === 'video') {
    return (
      <div className="relative overflow-hidden rounded-md bg-muted">
        <video
          src={resolveMediaUrl(url)}
          className="max-h-80 w-full object-cover"
          controls
          playsInline
          preload="metadata"
        />
        <Clapperboard
          size={18}
          className="absolute bottom-2 right-2 text-white drop-shadow"
          aria-hidden="true"
        />
      </div>
    )
  }
  return (
    <img
      src={resolveMediaUrl(url)}
      alt=""
      className="max-h-80 w-full rounded-md object-cover"
    />
  )
}

function CreatorBlock({ item }: { item: RiverItem }) {
  const creator = payloadText(item.renderPayload, 'creatorDisplayName')
  const avatarUrl = payloadText(item.renderPayload, 'creatorAvatarUrl')
  const isSystem = item.creatorType === 'SYSTEM'
  const campaignId = item.creatorCampaignId ?? (item.sourceEntityType === 'Campaign' ? item.sourceEntityId : null)
  const partyHref = riverPartyHref(item)

  // Party-authored system items: the display name is the party noun.
  const nameHref =
    item.sourceEntityType === 'Party' || (isSystem && partyHref && !campaignId)
      ? partyHref
      : null

  const avatar = isSystem ? (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted">
      <Landmark size={18} className="text-muted-foreground" aria-hidden="true" />
    </div>
  ) : (
    <Avatar
      src={avatarUrl ? resolveMediaUrl(avatarUrl) : null}
      name={creator ?? undefined}
      size="md"
    />
  )

  return (
    <div className="flex gap-3">
      {campaignId ? (
        <CampaignProfileLink campaignId={campaignId} className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{avatar}</CampaignProfileLink>
      ) : nameHref ? (
        <Link to={nameHref} className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {avatar}
        </Link>
      ) : (
        avatar
      )}
      <div className="min-w-0 flex-1">
        {creator ? (
          campaignId ? (
            <CampaignProfileLink campaignId={campaignId} className="text-sm font-semibold text-foreground hover:underline">{creator}</CampaignProfileLink>
          ) : nameHref ? (
            <NounLink to={nameHref} className="text-sm font-semibold text-foreground">
              {creator}
            </NounLink>
          ) : (
            <p className="text-sm font-medium text-foreground">{creator}</p>
          )
        ) : null}
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          <span>{riverItemTypeLabel(item)}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={item.publishedAt} title={new Date(item.publishedAt).toLocaleString()}>
            {formatRelativeTime(item.publishedAt)}
          </time>
          <span aria-hidden="true">·</span>
          <Globe2 size={12} aria-label="Public" />
          {isSystem ? <Badge tone="muted">System</Badge> : null}
        </div>
      </div>
    </div>
  )
}

export function buildRiverCollectionConfig(): CollectionConfig<RiverItem> {
  return {
    variant: 'river',
    emptyTitle: 'Your home feed is quiet',
    emptyDescription: 'Items appear here once the projection worker publishes them.',
    getItemKey: (item) => item.id,
    renderItem: ({ item }) => {
      const title =
        payloadText(item.renderPayload, 'title') ??
        payloadText(item.renderPayload, 'excerpt') ??
        item.renderKind
      const excerpt = payloadText(item.renderPayload, 'excerpt')
      const mediaUrl = payloadText(item.renderPayload, 'mediaThumbnailUrl')
        ?? payloadText(item.renderPayload, 'mediaUrl')
        ?? payloadText(item.renderPayload, 'thumbnailUrl')
      const mediaKind = payloadText(item.renderPayload, 'mediaKind')
      const href = riverItemHref(item)
      const showExcerpt = excerpt && excerpt !== title
      const participants = payloadParticipants(item.renderPayload)
      const partyHref = riverPartyHref(item)
      const partyName = payloadText(item.renderPayload, 'partyName')
      const categoryName = payloadText(item.renderPayload, 'categoryName')
      const finalizedContestResult = item.sourceEntityType === 'Contest'
        ? contestResult(item.renderPayload)
        : null

      return (
        <article className="overflow-hidden py-6">
          <div className="pb-4">
            <CreatorBlock item={item} />

            <div className="mt-4 space-y-3">
            {categoryName ? <Badge tone="muted">{categoryName}</Badge> : null}
            {item.sourceEntityType === 'Campaign' ? <CampaignProfileLink campaignId={item.sourceEntityId} className="block text-base font-semibold leading-snug text-foreground hover:underline">{title}</CampaignProfileLink> : <NounLink to={href} className="block text-base font-semibold leading-snug text-foreground">{title}</NounLink>}

            {showExcerpt ? (
              <p className="text-sm leading-6 text-foreground/80 line-clamp-3">{excerpt}</p>
            ) : null}

            {participants.length > 0 ? (
              <p className="text-sm text-muted-foreground">
                {participants.map((p, i) => (
                  <span key={p.campaignId}>
                    {i > 0 ? <span className="text-muted-foreground"> vs </span> : null}
                    <CampaignNounLink campaignId={p.campaignId} fallback={p.publicName} className="text-sm" />
                  </span>
                ))}
              </p>
            ) : null}

            {partyName && partyHref && item.sourceEntityType !== 'Party' ? (
              <p className="text-sm text-muted-foreground">
                Party:{' '}
                <NounLink to={partyHref} className="text-sm">
                  {partyName}
                </NounLink>
              </p>
            ) : null}

              <RiverLifecycleMeta item={item} />
            </div>
          </div>

          {mediaUrl ? (
            <MediaThumb url={mediaUrl} kind={mediaKind} />
          ) : item.renderKind === RIVER_RENDER_KIND.postStory
            || item.renderKind.includes('image')
            || item.renderKind.includes('video') ? (
            <div className="flex h-40 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <ImageIcon size={20} aria-hidden="true" />
            </div>
          ) : null}

          {item.sourceEntityType === 'Poll' ? (
            <div className="space-y-3 pb-1 pt-1">
              <PollResultsSummary item={item} />
              <InlinePollCard item={item} />
            </div>
          ) : null}

          {finalizedContestResult ? <ContestResultSummary result={finalizedContestResult} /> : null}

          <RiverEngagement item={item} />
        </article>
      )
    },
  }
}
