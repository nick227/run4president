import { useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { buildPollDetailRecordConfig } from '@/presentation/entity-configs/poll/poll.detail.record'
import { mapPoll, usePollQuery } from '@/application/queries/poll.queries'
import { usePublishPollCommand } from '@/application/commands/poll.commands'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'

export function PollRecordComposition() {
  const { pollId } = useParams<{ pollId: string }>()
  const query = usePollQuery(pollId!)
  const me = useCurrentUserQuery()
  const publishPoll = usePublishPollCommand(pollId!)
  const poll = query.data?.data ? mapPoll(query.data.data) : null

  if (!poll && !query.isLoading) {
    return <p className="text-muted-foreground">Poll not found.</p>
  }

  const isOwner = Boolean(poll?.ownerCampaignId && poll.ownerCampaignId === me.data?.data?.campaignId)
  const canPublish = isOwner && poll?.status === 'DRAFT'

  async function onPublish() {
    try {
      await publishPoll.mutateAsync()
      toast.success('Poll published')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not publish poll')
    }
  }

  return (
    <RecordSurface
      config={
        poll
          ? buildPollDetailRecordConfig(poll, {
              canPublish,
              isPublishing: publishPoll.isPending,
              onPublish,
            })
          : { variant: 'public', title: '', sections: [] }
      }
      isLoading={query.isLoading}
      errorMessage={query.error ? 'Could not load poll.' : null}
    />
  )
}
