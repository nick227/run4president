import { useNavigate } from 'react-router-dom'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { useNotifications, useMarkNotificationsRead } from '@project/sdk'
import { Button } from '@/presentation/ui/forms/Button'
import type { CollectionConfig } from '@/presentation/surfaces/collection/collection.types'
import { SectionNavigation } from '@/presentation/ui/navigation/SectionNavigation'
import { routePath } from '@/app/routing/routeManifest'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'

type NotificationRow = {
  id: string
  type: string
  title: string
  body: string | null
  href: string | null
  actorDisplayName: string | null
  isRead: boolean
  createdAt: string
}

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

export function InboxComposition() {
  usePageBreadcrumbs([{ label: 'Inbox' }])
  const navigate = useNavigate()
  const query = useNotifications()
  const markRead = useMarkNotificationsRead()

  const items: NotificationRow[] = (query.data?.pages.flatMap((p) => p.data) ?? []).map((n) => ({
    id: n.id ?? '',
    type: n.type ?? '',
    title: n.title ?? 'Notification',
    body: n.body ?? null,
    href: n.href ?? null,
    actorDisplayName: n.actorDisplayName ?? null,
    isRead: n.isRead ?? false,
    createdAt: n.createdAt ?? new Date().toISOString(),
  }))

  function handleClick(item: NotificationRow) {
    if (!item.isRead) markRead.mutate([item.id])
    if (item.href) navigate(item.href)
  }

  const config: CollectionConfig<NotificationRow> = {
    variant: 'notification',
    title: 'Inbox',
    headerAction: (
      <Button size="sm" variant="ghost" onClick={() => markRead.mutate(undefined)}>
        Mark all read
      </Button>
    ),
    emptyTitle: 'No notifications',
    emptyDescription: "You're all caught up.",
    getItemKey: (item) => item.id,
    renderItem: ({ item }) => (
      <button
        type="button"
        onClick={() => handleClick(item)}
        className={`w-full text-left flex items-start gap-3 py-3 px-1 rounded-md transition-colors ${
          item.isRead ? 'opacity-60' : 'bg-accent/30'
        } hover:bg-accent/50`}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-sm font-medium leading-snug">{item.title}</p>
          {item.body ? <p className="text-xs text-muted-foreground">{item.body}</p> : null}
        </div>
        <span className="text-[11px] text-muted-foreground whitespace-nowrap">
          {relativeTime(item.createdAt)}
        </span>
        {!item.isRead ? (
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />
        ) : null}
      </button>
    ),
  }

  return (
    <div className="space-y-6">
      <SectionNavigation label="Inbox sections" items={[{ label: 'Notifications', to: routePath('inbox.index'), routeIds: ['inbox.index'] }, { label: 'Election invitations', to: routePath('inbox.invitations'), routeIds: ['inbox.invitations'] }]} />
      <CollectionSurface
      config={config}
      items={items}
      isLoading={query.isLoading}
      isFetchingMore={query.isFetchingNextPage}
      hasMore={query.hasNextPage}
      onLoadMore={() => query.fetchNextPage()}
      errorMessage={query.error ? 'Could not load notifications.' : null}
      />
    </div>
  )
}
