import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { PageSpinner } from '@/presentation/ui/feedback/Spinner'

export function AuthGuard() {
  const location = useLocation()
  const { data, isLoading } = useCurrentUserQuery()
  if (isLoading) return <PageSpinner />
  if (!data?.data) {
    const returnTo = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />
  }
  return <Outlet />
}
