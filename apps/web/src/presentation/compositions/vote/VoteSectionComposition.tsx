import { Outlet } from 'react-router-dom'
import { SectionNavigation } from '@/presentation/ui/navigation/SectionNavigation'
import { routePath } from '@/app/routing/routeManifest'

export function VoteSectionComposition() {
  return (
    <div className="space-y-6">
      <SectionNavigation label="Vote sections" items={[
        { label: 'President', to: '/vote#president', routeIds: ['vote.index'] },
        { label: 'Elections', to: routePath('vote.elections'), routeIds: ['vote.elections', 'vote.election.category'] },
        { label: 'Polls', to: routePath('vote.polls'), routeIds: ['vote.polls'] },
        { label: 'Results', to: routePath('vote.results'), routeIds: ['vote.results'] },
      ]} />
      <Outlet />
    </div>
  )
}
