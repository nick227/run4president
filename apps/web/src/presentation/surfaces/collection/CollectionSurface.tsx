import { List } from 'lucide-react'
import { CollectionItem } from './CollectionItem'
import type { CollectionSurfaceProps } from './collection.types'
import { EmptyState } from '@/presentation/ui/feedback/EmptyState'
import { Skeleton } from '@/presentation/ui/feedback/Skeleton'
import { Button } from '@/presentation/ui/forms/Button'

export function CollectionSurface<T>({
  config,
  items,
  isLoading,
  isFetchingMore,
  hasMore,
  onLoadMore,
  errorMessage,
}: CollectionSurfaceProps<T>) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    )
  }

  if (errorMessage) {
    return <p className="text-sm text-destructive">{errorMessage}</p>
  }

  const showHeader = Boolean(config.title || config.description || config.headerAction)

  return (
    <div className="space-y-4">
      {showHeader ? (
        <header className="page-header">
          <div className="min-w-0 space-y-1">
            {config.title ? <h1 className="h1">{config.title}</h1> : null}
            {config.description ? (
              <p className="text-sm text-muted-foreground">{config.description}</p>
            ) : null}
          </div>
          {config.headerAction ? (
            <div className="page-header-actions">{config.headerAction}</div>
          ) : null}
        </header>
      ) : null}

      {items.length === 0 ? (
        <EmptyState icon={List} title={config.emptyTitle} description={config.emptyDescription} />
      ) : (
        <div>
          {items.map((item, index) => (
            <CollectionItem key={config.getItemKey(item)}>
              {config.renderItem({ item, index })}
            </CollectionItem>
          ))}
        </div>
      )}

      {hasMore && onLoadMore ? (
        <Button
          variant="outline"
          className="primary-action"
          loading={isFetchingMore}
          onClick={onLoadMore}
        >
          Load more
        </Button>
      ) : null}
    </div>
  )
}
