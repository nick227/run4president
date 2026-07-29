import { Navigate, Outlet } from 'react-router-dom'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { PageSpinner } from '@/presentation/ui/feedback/Spinner'

export function AuthGuard() {
  const { data, isLoading } = useCurrentUserQuery()
  if (isLoading) return <PageSpinner />
  if (!data?.data) return <Navigate to="/login" replace />
  return <Outlet />
}
