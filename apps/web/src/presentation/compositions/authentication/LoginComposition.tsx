import { useNavigate, useSearchParams } from 'react-router-dom'
import { FormSurface } from '@/presentation/surfaces/form/FormSurface'
import { buildLoginFormConfig } from '@/presentation/entity-configs/user/user.form'
import { useLoginCommand } from '@/application/commands/auth.commands'
import { AuthenticationPanel } from './AuthenticationPanel'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'

export function LoginComposition() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const login = useLoginCommand()
  const requestedReturnTo = searchParams.get('returnTo')
  const returnTo = requestedReturnTo?.startsWith('/') && !requestedReturnTo.startsWith('//')
    ? requestedReturnTo
    : '/'

  return (
    <AuthenticationPanel>
      <FormSurface
        config={buildLoginFormConfig()}
        isLoading={login.isPending}
        onSubmit={async (data) => {
          try {
            await login.mutateAsync(data)
            navigate(returnTo)
          } catch (err) {
            toast.error(err instanceof ApiError ? err.message : 'Login failed')
          }
        }}
        footer={
          <div className="flex flex-col gap-2 pt-2">
            <ActionLink to="/register" variant="outline" className="primary-action">
              Create an account
            </ActionLink>
            <ActionLink to="/auth/recover" variant="ghost" className="primary-action">
              Recover account
            </ActionLink>
          </div>
        }
      />
    </AuthenticationPanel>
  )
}
