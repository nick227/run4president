import { Outlet } from 'react-router-dom'
import { SectionNavigation } from '@/presentation/ui/navigation/SectionNavigation'

export function DiscoverSectionComposition() {
  return (
    <div className="space-y-6">
      <SectionNavigation label="Discover sections" items={[
        { label: 'Candidates', to: '/discover', routeIds: ['discover.index'] },
        { label: 'Parties', to: '/discover/parties', routeIds: ['discover.parties'] },
        { label: 'Debates', to: '/discover/debates', routeIds: ['discover.debates'] },
      ]} />
      <Outlet />
    </div>
  )
}
