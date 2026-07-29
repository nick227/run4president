import type { RiverItem } from '@/domain/entities/river-item/river-item.model'
import { Badge } from '@/presentation/ui/layout/Badge'
import { NounLink } from '@/presentation/ui/navigation/NounLink'
import { riverItemHref } from '@/domain/entities/river-item/river-item.links'

type LifecycleState = 'UPCOMING' | 'ACTIVE' | 'PAUSED' | 'PAST' | 'CANCELED'

function lifecycleState(payload: Record<string, unknown>): LifecycleState | null {
  const state = payload.lifecycleState
  return state === 'UPCOMING' || state === 'ACTIVE' || state === 'PAUSED'
    || state === 'PAST' || state === 'CANCELED'
    ? state
    : null
}

export function RiverLifecycleMeta({ item }: { item: RiverItem }) {
  const state = lifecycleState(item.renderPayload)
  if (!state) return null

  const startsAt = typeof item.renderPayload.startsAt === 'string'
    ? new Date(item.renderPayload.startsAt)
    : null
  const endedAt = typeof item.renderPayload.endedAt === 'string'
    ? new Date(item.renderPayload.endedAt)
    : null
  const label = state === 'ACTIVE'
    ? 'Live now'
    : state === 'UPCOMING'
      ? 'Upcoming'
      : state === 'PAUSED'
        ? 'Paused'
        : state === 'CANCELED'
          ? 'Canceled'
          : 'Completed'
  const tone = state === 'ACTIVE'
    ? 'success'
    : state === 'UPCOMING' || state === 'PAUSED'
      ? 'warning'
      : 'muted'
  const time = state === 'UPCOMING' && startsAt
    ? `Starts ${startsAt.toLocaleString()}`
    : state === 'PAST' && endedAt
      ? `Ended ${endedAt.toLocaleString()}`
      : state === 'PAUSED'
        ? 'Temporarily interrupted'
        : null
  const action = item.sourceEntityType === 'Debate'
    ? state === 'ACTIVE'
      ? 'Join live debate'
      : state === 'UPCOMING'
        ? 'View scheduled debate'
        : state === 'PAST'
          ? 'View debate record'
          : 'View debate'
    : null

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Badge tone={tone}>{label}</Badge>
      {time ? <span className="text-sm text-muted-foreground">{time}</span> : null}
      {action && state !== 'CANCELED' ? (
        <NounLink to={riverItemHref(item)} className="text-sm">
          {action}
        </NounLink>
      ) : null}
    </div>
  )
}
