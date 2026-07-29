import { useNavigate, useSearchParams } from 'react-router-dom'
import { FormSurface } from '@/presentation/surfaces/form/FormSurface'
import { buildRecoverConfirmFormConfig } from '@/presentation/entity-configs/user/user.form'
import { useConfirmRecoveryCommand } from '@/application/commands/auth.commands'
import { AuthShell } from './AuthShell'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'

export function RecoverConfirmComposition() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const confirm = useConfirmRecoveryCommand()
  const tokenFromUrl = params.get('token') ?? ''

  return (
    <AuthShell>
      <FormSurface
        config={{
          ...buildRecoverConfirmFormConfig(),
          defaultValues: { token: tokenFromUrl, newPassword: '' },
        }}
        isLoading={confirm.isPending}
        onSubmit={async (data) => {
          try {
            await confirm.mutateAsync(data)
            toast.success('Password updated')
            navigate('/login')
          } catch (err) {
            toast.error(err instanceof ApiError ? err.message : 'Reset failed')
          }
        }}
      />
    </AuthShell>
  )
}
