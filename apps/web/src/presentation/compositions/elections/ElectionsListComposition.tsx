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

      <Card>
        <CardContent className="pt-6 space-y-4 text-sm">
          <div className="space-y-0.5">
            <h3 className="font-semibold text-foreground">Every member is both a candidate and a voter.</h3>
            <p className="text-muted-foreground">Run for President and vote on one account.</p>
          </div>
          <div className="space-y-0.5">
            <h3 className="font-semibold text-foreground">Launching a campaign profile enters you in the race.</h3>
            <p className="text-muted-foreground">Creating your profile automatically enters you into the race.</p>
          </div>
          <div className="space-y-0.5">
            <h3 className="font-semibold text-foreground">Your profile is your public platform.</h3>
            <p className="text-muted-foreground">Showcase your key issues, positions, and introduction video.</p>
          </div>
          <div className="space-y-0.5">
            <h3 className="font-semibold text-foreground">Cast one presidential vote every 24 hours.</h3>
            <p className="text-muted-foreground">Change your vote or support a new candidate daily.</p>
          </div>
          <div className="space-y-0.5">
            <h3 className="font-semibold text-foreground">Elections decide the President for each 90-day term.</h3>
            <p className="text-muted-foreground">Daily votes build live rankings to determine the winner.</p>
          </div>
          <div className="space-y-0.5">
            <h3 className="font-semibold text-foreground">The River feed shows live campaign activity.</h3>
            <p className="text-muted-foreground">See all posts, polls, and debates in one feed.</p>
          </div>
          <div className="space-y-0.5">
            <h3 className="font-semibold text-foreground">Candidates challenge each other to chat debates.</h3>
            <p className="text-muted-foreground">The community votes on the winner of live debates.</p>
          </div>
          <div className="space-y-0.5">
            <h3 className="font-semibold text-foreground">Members form and join political parties.</h3>
            <p className="text-muted-foreground">Coordinate campaigns, vote in polls, and elect party leaders.</p>
          </div>
          <div className="space-y-0.5">
            <h3 className="font-semibold text-foreground">Answer and create structured opinion polls.</h3>
            <p className="text-muted-foreground">Share your stance or test public opinion on issues.</p>
          </div>
          <div className="space-y-0.5">
            <h3 className="font-semibold text-foreground">Use direct messages for private coordination.</h3>
            <p className="text-muted-foreground">Connect privately with candidates and voters to discuss strategy.</p>
          </div>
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
