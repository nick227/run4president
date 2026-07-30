import { useNavigate } from 'react-router-dom'
import { FormSurface } from '@/presentation/surfaces/form/FormSurface'
import { buildRegisterFormConfig } from '@/presentation/entity-configs/user/user.form'
import { useRegisterCommand } from '@/application/commands/auth.commands'
import { AuthenticationPanel } from './AuthenticationPanel'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'

export function RegisterComposition() {
  const navigate = useNavigate()
  const register = useRegisterCommand()

  return (
    <AuthenticationPanel>
      <FormSurface
        config={buildRegisterFormConfig()}
        isLoading={register.isPending}
        onSubmit={async (data) => {
          try {
            await register.mutateAsync(data)
            navigate('/onboarding')
          } catch (err) {
            toast.error(err instanceof ApiError ? err.message : 'Registration failed')
          }
        }}
        footer={
          <div className="pt-2">
            <ActionLink to="/login" variant="outline" className="primary-action">
              Sign in
            </ActionLink>
          </div>
        }
      />
    </AuthenticationPanel>
  )
}
