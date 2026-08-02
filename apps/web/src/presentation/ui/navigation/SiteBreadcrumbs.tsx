import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { routeBreadcrumbs } from '@/app/routing/routeManifest'

export type BreadcrumbItem = {
  label: string
  to?: string
}

type RegisteredTrail = {
  pathname: string
  items: BreadcrumbItem[]
}

const BreadcrumbContext = createContext<{
  trail: RegisteredTrail | null
  setTrail: (trail: RegisteredTrail | null) => void
} | null>(null)

export function BreadcrumbProvider({ children }: { children: ReactNode }) {
  const [trail, setTrail] = useState<RegisteredTrail | null>(null)
  return <BreadcrumbContext.Provider value={{ trail, setTrail }}>{children}</BreadcrumbContext.Provider>
}

export function usePageBreadcrumbs(items: BreadcrumbItem[]) {
  const context = useContext(BreadcrumbContext)
  const setTrail = context?.setTrail
  const { pathname } = useLocation()
  const signature = JSON.stringify(items)
  const stableItems = useMemo(() => JSON.parse(signature) as BreadcrumbItem[], [signature])

  useEffect(() => {
    setTrail?.({ pathname, items: stableItems })
    return () => setTrail?.(null)
  }, [setTrail, pathname, stableItems])
}

export function SiteBreadcrumbs() {
  const context = useContext(BreadcrumbContext)
  const { pathname } = useLocation()
  const registeredItems = context?.trail?.pathname === pathname ? context.trail.items : null
  const manifestItems = routeBreadcrumbs(pathname)
  const items = registeredItems ?? manifestItems

  const includesHome = items[0]?.to === '/' || items[0]?.label === 'Home'
  if (!items.length || (includesHome && items.length === 1)) return null

  return (
    <nav aria-label="Breadcrumb" className="mb-4 min-w-0">
      <ol className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
        {!includesHome ? <li><Link to="/" className="rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Home</Link></li> : null}
        {items.map((item, index) => {
          const current = index === items.length - 1
          return (
            <li key={`${item.to ?? ''}-${item.label}`} className="flex min-w-0 items-center gap-1">
              <ChevronRight aria-hidden="true" size={14} className="shrink-0" />
              {item.to && !current ? (
                <Link to={item.to} className="truncate rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{item.label}</Link>
              ) : (
                <span className="truncate text-foreground" aria-current={current ? 'page' : undefined}>{item.label}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
