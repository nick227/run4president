import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildElectionCollectionConfig } from '@/presentation/entity-configs/election/election.collection'
import { Card, CardContent } from '@/presentation/ui/layout/Card'
import { useElectionsQuery } from '@/application/queries/election.queries'
import { CurrentPresidentHero } from '@/presentation/capabilities/current-president/CurrentPresidentHero'


export function ElectionsListComposition() {
  const running = useElectionsQuery({ status: 'OPEN' })
  const previous = useElectionsQuery({ status: 'CERTIFIED' })

  const runningItems = running.data?.pages.flatMap((page) => page.data) ?? []
  const previousItems = previous.data?.pages.flatMap((page) => page.data) ?? []

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="h1">Elections</h1>
        <CurrentPresidentHero />
      </div>

      <section className="space-y-2">
        <h2 className="h2">Currently running</h2>
        <CollectionSurface
          config={buildElectionCollectionConfig({
            emptyTitle: 'No elections are open right now',
            emptyDescription: 'Check back once a new term or party race begins.',
          })}
          items={runningItems}
          isLoading={running.isLoading}
          isFetchingMore={running.isFetchingNextPage}
          hasMore={running.hasNextPage}
          onLoadMore={() => running.fetchNextPage()}
          errorMessage={running.error ? 'Could not load current elections.' : null}
        />
      </section>

      <section className="space-y-2">
        <h2 className="h2">Previous results</h2>
        <CollectionSurface
          config={buildElectionCollectionConfig({
            emptyTitle: 'No certified results yet',
            emptyDescription: 'Past terms and elections will appear here once certified.',
          })}
          items={previousItems}
          isLoading={previous.isLoading}
          isFetchingMore={previous.isFetchingNextPage}
          hasMore={previous.hasNextPage}
          onLoadMore={() => previous.fetchNextPage()}
          errorMessage={previous.error ? 'Could not load previous results.' : null}
        />
      </section>
    </div>
  )
}
