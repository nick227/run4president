import { Link, Outlet, useLocation } from 'react-router-dom'
import { Home, Compass, UserRound, Landmark, Bell, Plus, FileText, ClipboardList, MessageSquare, type LucideIcon } from 'lucide-react'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useUnreadNotificationCount } from '@project/sdk'
import { cn } from '@/presentation/ui/cn'
import { BreadcrumbProvider, SiteBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'
import { PRIMARY_SECTIONS, resolveSection, routePath, type SectionId } from '@/app/routing/routeManifest'

type NavItem = { to: string; label: string; icon: LucideIcon; badge?: number; active: boolean }

const sectionIcons: Record<SectionId, LucideIcon> = {
  home: Home,
  discover: Compass,
  vote: Landmark,
  inbox: Bell,
  me: UserRound,
}

export function Shell() {
  const location = useLocation()
  const me = useCurrentUserQuery()
  const isAuthenticated = Boolean(me.data?.data)
  const campaignHandle = me.data?.data?.campaignHandle
  const unread = useUnreadNotificationCount({ enabled: isAuthenticated })
  const unreadCount = unread.data?.data?.count ?? 0

  const path = location.pathname
  const ownProfilePath = campaignHandle ? candidateProfilePath(campaignHandle) : null
  const activeSection = resolveSection(path, ownProfilePath)
  const navItems: NavItem[] = PRIMARY_SECTIONS.map((route) => {
    const requiresIdentity = route.section === 'inbox' || route.section === 'me'
    return {
      to: requiresIdentity && !isAuthenticated ? '/login' : route.path,
      label: route.section === 'me' && !isAuthenticated ? 'Sign in' : route.label,
      icon: sectionIcons[route.section],
      badge: route.section === 'inbox' ? unreadCount : undefined,
      active: activeSection === route.section,
    }
  })

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to content
      </a>

      <aside className="hidden md:flex fixed left-0 top-0 h-full w-56 flex-col border-r px-3 py-6 gap-1">
        <div className="px-3 pb-4">
          <p className="text-sm font-semibold tracking-tight">Run For President</p>
        </div>
        <div className="flex-1 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                  'flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-[color,background-color,transform] duration-150 active:scale-[0.98]',
                  item.active
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/50 active:bg-accent',
                )}
            >
              <span className="relative">
                <item.icon size={20} />
                {item.badge ? (
                  <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </span>
              {item.label}
            </Link>
          ))}
        </div>
        {isAuthenticated ? <details className="group relative"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-accent/50 hover:text-foreground"><Plus size={18} />Create</summary><div className="absolute bottom-12 left-0 z-20 w-48 overflow-hidden rounded-lg border border-border bg-popover p-1 shadow-lg">{[
          { to: '/compose', label: 'Post or story', icon: FileText },
          { to: routePath('vote.poll.create'), label: 'Poll', icon: ClipboardList },
          { to: routePath('vote.election.create'), label: 'Election or vote', icon: Landmark },
          { to: '/debates/new', label: 'Debate challenge', icon: MessageSquare },
        ].map(({ to, label, icon: Icon }) => <Link key={to} to={to} onClick={(event) => event.currentTarget.closest('details')?.removeAttribute('open')} className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent"><Icon size={16} />{label}</Link>)}</div></details> : null}
      </aside>

      <main id="main-content" tabIndex={-1} className="md:ml-56 pb-24 md:pb-0 min-h-screen outline-none">
        <div className="max-w-xl mx-auto px-4 py-5">
          <BreadcrumbProvider>
            <SiteBreadcrumbs />
            <Outlet />
          </BreadcrumbProvider>
        </div>
      </main>

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-10 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80"
        aria-label="Primary"
      >
        <div className="flex justify-around px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1">
          {navItems.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              aria-current={item.active ? 'page' : undefined}
              className={cn(
                  'flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-1 text-[11px] font-medium transition-[color,background-color,transform] duration-150 active:scale-[0.96]',
                  item.active ? 'text-primary' : 'text-muted-foreground active:bg-accent/60',
                )}
            >
              <span className="relative">
                <item.icon size={22} strokeWidth={2.25} />
                {item.badge ? (
                  <span className="absolute -top-1 -right-2 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-primary px-0.5 text-[9px] font-bold text-primary-foreground">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </span>
              <span>{item.label}</span>
            </Link>
          ))}
        </div>
      </nav>
    </div>
  )
}
