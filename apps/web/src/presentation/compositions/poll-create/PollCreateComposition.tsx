import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'
import { FormSurface } from '@/presentation/surfaces/form/FormSurface'
import { buildCreatePollFormConfig } from '@/presentation/entity-configs/poll/poll.create.form'
import type { CreatePollFormInput } from '@/domain/entities/poll/poll.schema'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useCreatePollCommand } from '@/application/commands/poll.commands'
import { QuestionPicker } from '@/presentation/capabilities/question-picker/QuestionPicker'
import { EmptyState } from '@/presentation/ui/feedback/EmptyState'
import { ListChecks } from 'lucide-react'

export function PollCreateComposition() {
  const navigate = useNavigate()
  const me = useCurrentUserQuery()
  const campaignId = me.data?.data?.campaignId ?? null
  const createPoll = useCreatePollCommand()

  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([])

  if (me.isLoading) return null

  if (!campaignId) {
    return (
      <EmptyState
        icon={ListChecks}
        title="Launch a campaign first"
        description="Only campaigns can create polls right now."
      />
    )
  }

  async function onSubmit(data: CreatePollFormInput) {
    if (selectedQuestionIds.length === 0) {
      toast.error('Pick at least one question')
      return
    }
    try {
      const created = await createPoll.mutateAsync({
        ownerType: 'CAMPAIGN',
        ownerCampaignId: campaignId!,
        purpose: data.purpose || undefined,
        questions: selectedQuestionIds.map((questionVersionId, index) => ({
          questionVersionId,
          order: index,
        })),
      })
      toast.success('Poll created')
      navigate(`/polls/${created.data!.id}`)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not create poll')
    }
  }

  return (
    <FormSurface<CreatePollFormInput>
      config={buildCreatePollFormConfig()}
      isLoading={createPoll.isPending}
      onSubmit={onSubmit}
      footer={
        <section className="space-y-3">
          <h2 className="text-sm font-medium">Questions</h2>
          <QuestionPicker selectedIds={selectedQuestionIds} onChange={setSelectedQuestionIds} />
        </section>
      }
    />
  )
}
