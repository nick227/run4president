import { Link, useLocation } from 'react-router-dom'
import { cn } from '@/presentation/ui/cn'
import { resolveRoute, type RouteId } from '@/app/routing/routeManifest'

export type SectionNavigationItem = { label: string; to: string; routeIds?: readonly RouteId[] }

export function SectionNavigation({ label, items }: { label: string; items: SectionNavigationItem[] }) {
  const location = useLocation()
  const current = `${location.pathname}${location.hash}`
  const currentRouteId = resolveRoute(location.pathname)?.id

  return (
    <nav aria-label={label} className="-mx-1 overflow-x-auto px-1">
      <div className="flex min-w-max gap-1 rounded-lg bg-muted p-1">
        {items.map((item) => {
          const [targetPath, targetHash] = item.to.split('#')
          const manifestActive = Boolean(
            currentRouteId
            && item.routeIds?.includes(currentRouteId)
            && (!targetHash || location.hash === `#${targetHash}` || (targetHash === 'president' && !location.hash)),
          )
          const active = manifestActive || current === item.to
            || (!targetHash && location.pathname === targetPath)
            || (targetHash === 'president' && location.pathname === targetPath && !location.hash)
          return <Link key={item.to} to={item.to} aria-current={active ? 'page' : undefined} className={cn('rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground', active && 'bg-background text-foreground shadow-sm')}>{item.label}</Link>
        })}
      </div>
    </nav>
  )
}
