import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildRiverCollectionConfig } from '@/presentation/entity-configs/river/river.collection'
import { mapRiverItem, useRiverQuery } from '@/application/queries/river.queries'
import {
  mapCampaignSummary,
  useCandidateDirectoryQuery,
} from '@/application/queries/candidate.queries'
import { mapPost, useStoryDirectoryQuery } from '@/application/queries/post.queries'
import { PostComposerComposition } from '@/presentation/compositions/post-composer/PostComposerComposition'
import { RiverDiscoveryShelves } from '@/presentation/capabilities/river-discovery/RiverDiscoveryShelves'
import { CurrentPresidentHero } from '@/presentation/capabilities/current-president/CurrentPresidentHero'
import { Button } from '@/presentation/ui/forms/Button'
import type { Post } from '@/domain/entities/post/post.model'

export function RiverComposition() {
  const [isComposing, setIsComposing] = useState(false)
  const river = useRiverQuery()
  const candidateDirectory = useCandidateDirectoryQuery({ status: 'ACTIVE' })
  const storyDirectory = useStoryDirectoryQuery()
  const config = buildRiverCollectionConfig()
  const items = (river.data?.pages.flatMap((page) => page.data) ?? []).map(mapRiverItem)
  const candidates = (
    candidateDirectory.data?.pages.flatMap((page) => page.data) ?? []
  ).map(mapCampaignSummary)
  const stories = (
    storyDirectory.data?.pages.flatMap((page) => page.data) ?? []
  ).map((story) => mapPost(story as Post))

  return (
    <div className="space-y-6">
      <header className="page-header">
        <div className="space-y-1">
          <h1 className="h1">Home</h1>
          <p className="text-sm text-muted-foreground">Campaign updates and civic activity from across the network.</p>
        </div>
        <div className="page-header-actions">
          <Button
            type="button"
            variant={isComposing ? 'ghost' : 'default'}
            onClick={() => setIsComposing((current) => !current)}
          >
            {isComposing ? <X className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            {isComposing ? 'Close composer' : 'New post'}
          </Button>
        </div>
      </header>

      <CurrentPresidentHero />

      {isComposing ? (
        <PostComposerComposition
          mode="inline"
          inlineContext="river"
          onCancel={() => setIsComposing(false)}
          onPublished={() => setIsComposing(false)}
        />
      ) : null}

      <CollectionSurface
        config={config}
        items={items}
        isLoading={river.isLoading}
        isFetchingMore={river.isFetchingNextPage}
        hasMore={river.hasNextPage}
        onLoadMore={() => river.fetchNextPage()}
        errorMessage={river.error ? 'Could not load your home feed.' : null}
        interlude={{
          afterIndex: 2,
          content: (
            <RiverDiscoveryShelves
              candidates={candidates}
              stories={stories}
              isLoading={candidateDirectory.isLoading || storyDirectory.isLoading}
            />
          ),
        }}
      />
    </div>
  )
}
