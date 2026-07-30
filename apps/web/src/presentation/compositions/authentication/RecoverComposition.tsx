import { FormSurface } from '@/presentation/surfaces/form/FormSurface'
import { buildRecoverFormConfig } from '@/presentation/entity-configs/user/user.form'
import { useRequestRecoveryCommand } from '@/application/commands/auth.commands'
import { AuthenticationPanel } from './AuthenticationPanel'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'

export function RecoverComposition() {
  const recover = useRequestRecoveryCommand()

  return (
    <AuthenticationPanel>
      <FormSurface
        config={buildRecoverFormConfig()}
        isLoading={recover.isPending}
        onSubmit={async (data) => {
          try {
            await recover.mutateAsync(data)
            toast.success('If that account exists, recovery instructions were sent.')
          } catch (err) {
            toast.error(err instanceof ApiError ? err.message : 'Recovery failed')
          }
        }}
        footer={
          <div className="pt-2">
            <ActionLink to="/login" variant="ghost" className="primary-action">
              Back to sign in
            </ActionLink>
          </div>
        }
      />
    </AuthenticationPanel>
  )
}
