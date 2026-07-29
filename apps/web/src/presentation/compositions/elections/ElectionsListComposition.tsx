import { CollectionSurface } from '@/presentation/surfaces/collection/CollectionSurface'
import { buildElectionCollectionConfig } from '@/presentation/entity-configs/election/election.collection'
import { useElectionsQuery } from '@/application/queries/election.queries'
import { CurrentPresidentHero } from '@/presentation/capabilities/current-president/CurrentPresidentHero'
import { Card, CardContent } from '@/presentation/ui/layout/Card'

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

      <Card>
        <CardContent className="space-y-2 pt-4 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">Every member runs for President by default</strong> —
            launching your campaign is the only step; there's no separate registration to enter a race.
          </p>
          <p>
            Anyone can vote for any active candidate once every 24 hours. Each vote locks for that
            period, so give it to the candidate who's earned it right now — it's a real signal that
            feeds the day/month/year/all-time rankings and whichever presidential term is currently
            open, shown above.
          </p>
        </CardContent>
      </Card>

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
