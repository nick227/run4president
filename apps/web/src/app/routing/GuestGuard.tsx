import { Navigate, Outlet } from 'react-router-dom'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { PageSpinner } from '@/presentation/ui/feedback/Spinner'

/** Redirects authenticated users away from login/register/recover. */
export function GuestGuard() {
  const { data, isLoading } = useCurrentUserQuery()
  if (isLoading) return <PageSpinner />
  if (data?.data) return <Navigate to="/" replace />
  return <Outlet />
}
