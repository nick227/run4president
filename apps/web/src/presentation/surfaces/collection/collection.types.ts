import type { ReactNode } from 'react'

export type CollectionVariant =
  | 'directory'
  | 'feed'
  | 'river'
  | 'search'
  | 'picker'
  | 'notification'
  | 'moderation'
  | 'ranking'
  | 'transcript'
  | 'overlay'
  | 'admin'

export type CollectionItemRenderProps<T> = {
  item: T
  index: number
}

export type CollectionConfig<T> = {
  variant: CollectionVariant
  title?: string
  description?: string
  /** Primary page action — placed top-right on desktop, full-width under title on mobile. */
  headerAction?: ReactNode
  emptyTitle: string
  emptyDescription?: string
  renderItem: (props: CollectionItemRenderProps<T>) => ReactNode
  getItemKey: (item: T) => string
}

export type CollectionSurfaceProps<T> = {
  config: CollectionConfig<T>
  items: T[]
  isLoading?: boolean
  isFetchingMore?: boolean
  hasMore?: boolean
  onLoadMore?: () => void
  errorMessage?: string | null
  interlude?: {
    afterIndex?: number
    content: ReactNode
  }
}
