import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Home, Users, UserRound, ClipboardList, Landmark, LogOut, MessageSquare, BookOpen, Bell, type LucideIcon } from 'lucide-react'
import { useLogoutCommand } from '@/application/commands/auth.commands'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useUnreadNotificationCount } from '@project/sdk'
import { cn } from '@/presentation/ui/cn'
import { Button } from '@/presentation/ui/forms/Button'

type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean; badge?: number }

export function Shell() {
  const logout = useLogoutCommand()
  const navigate = useNavigate()
  const me = useCurrentUserQuery()
  const isAuthenticated = Boolean(me.data?.data)
  const campaignHandle = me.data?.data?.campaignHandle
  const unread = useUnreadNotificationCount({ enabled: isAuthenticated })
  const unreadCount = unread.data?.data?.count ?? 0

  const navItems: NavItem[] = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/stories', label: 'Stories', icon: BookOpen },
    { to: '/campaigns', label: 'Candidates', icon: Users, end: true },
    { to: '/elections', label: 'Elections', icon: Landmark },
    { to: '/polls', label: 'Polls', icon: ClipboardList },
    { to: '/debates', label: 'Debates', icon: MessageSquare },
    ...(isAuthenticated ? [{ to: '/inbox', label: 'Inbox', icon: Bell, badge: unreadCount }] : []),
    {
      to: isAuthenticated ? (campaignHandle ? `/${campaignHandle}` : '/onboarding') : '/login',
      label: isAuthenticated ? 'Profile' : 'Sign in',
      icon: UserRound,
      end: true,
    },
  ]

  async function handleLogout() {
    await logout.mutateAsync()
    navigate('/login', { replace: true })
  }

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
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-[color,background-color,transform] duration-150 active:scale-[0.98]',
                  isActive
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/50 active:bg-accent',
                )
              }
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
            </NavLink>
          ))}
        </div>
        {isAuthenticated ? (
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start gap-3 px-3"
            onClick={handleLogout}
          >
            <LogOut size={18} />
            Log out
          </Button>
        ) : null}
      </aside>

      <main id="main-content" tabIndex={-1} className="md:ml-56 pb-24 md:pb-0 min-h-screen outline-none">
        <div className="max-w-xl mx-auto px-4 py-5">
          <Outlet />
        </div>
      </main>

      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-10 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80"
        aria-label="Primary"
      >
        <div className="flex justify-around px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] pt-1">
          {navItems.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-14 min-w-[4.5rem] flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-2 text-[11px] font-medium transition-[color,background-color,transform] duration-150 active:scale-[0.96]',
                  isActive ? 'text-primary' : 'text-muted-foreground active:bg-accent/60',
                )
              }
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
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
