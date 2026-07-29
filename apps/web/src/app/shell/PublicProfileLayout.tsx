import { Link, Outlet } from 'react-router-dom'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'

export function PublicProfileLayout() {
  const me = useCurrentUserQuery()

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-4">
          <Link to="/" className="text-sm font-semibold tracking-tight">
            Run For President
          </Link>
          <Link
            to={me.data?.data ? '/' : '/login'}
            className="text-sm font-medium text-primary hover:underline"
          >
            {me.data?.data ? 'River' : 'Sign in'}
          </Link>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-xl px-4 py-5">
        <Outlet />
      </main>
    </div>
  )
}
