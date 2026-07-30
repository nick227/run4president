import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildElectionCollectionConfig } from '@/presentation/entity-configs/election/election.collection'
import { useElectionsQuery } from '@/application/queries/election.queries'
import { CurrentPresidentHero } from '@/presentation/capabilities/current-president/CurrentPresidentHero'

const PRESIDENTIAL = 'PRESIDENTIAL_RANKING' as const

export function ElectionsListComposition() {
  const running = useElectionsQuery({ kind: PRESIDENTIAL, status: 'OPEN' })
  const previous = useElectionsQuery({ kind: PRESIDENTIAL, status: 'CERTIFIED' })

  const runningItems = running.data?.pages.flatMap((page) => page.data) ?? []
  const previousItems = previous.data?.pages.flatMap((page) => page.data) ?? []

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="h1">Presidential race</h1>
        <p className="text-sm text-muted-foreground">
          Continuous voting across presidential terms. The current leader holds office until the next term certifies a successor.
        </p>
        <CurrentPresidentHero />
      </div>

      <section className="space-y-2">
        <h2 className="h2">Current term</h2>
        <CollectionSurface
          config={buildElectionCollectionConfig({
            emptyTitle: 'No presidential term is open right now',
            emptyDescription: 'Check back once the next term begins.',
          })}
          items={runningItems}
          isLoading={running.isLoading}
          isFetchingMore={running.isFetchingNextPage}
          hasMore={running.hasNextPage}
          onLoadMore={() => running.fetchNextPage()}
          errorMessage={running.error ? 'Could not load the current term.' : null}
        />
      </section>

      <section className="space-y-2">
        <h2 className="h2">Past terms</h2>
        <CollectionSurface
          config={buildElectionCollectionConfig({
            emptyTitle: 'No certified terms yet',
            emptyDescription: 'Past presidential terms will appear here once certified.',
          })}
          items={previousItems}
          isLoading={previous.isLoading}
          isFetchingMore={previous.isFetchingNextPage}
          hasMore={previous.hasNextPage}
          onLoadMore={() => previous.fetchNextPage()}
          errorMessage={previous.error ? 'Could not load past terms.' : null}
        />
      </section>
    </div>
  )
}
