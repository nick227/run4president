import { useCastVoteCommand } from '@/application/commands/voting.commands'
import { useVoteEligibilityQuery } from '@/application/queries/voting.queries'
import { Button } from '@/presentation/ui/forms/Button'
import { ApiError } from '@project/sdk'
import { toast } from 'sonner'

type VoteControlProps = {
  campaignId: string
  canVote: boolean
  /** When provided, skips a duplicate eligibility query. */
  canVoteNow?: boolean
  nextEligibleAt?: string | null
}

export function VoteControl({
  campaignId,
  canVote,
  canVoteNow: canVoteNowProp,
  nextEligibleAt: nextEligibleAtProp,
}: VoteControlProps) {
  const hasExternalEligibility = canVoteNowProp !== undefined
  const eligibility = useVoteEligibilityQuery(campaignId, { enabled: !hasExternalEligibility })
  const castVote = useCastVoteCommand(campaignId)

  const nextEligibleAt = hasExternalEligibility
    ? nextEligibleAtProp
    : eligibility.data?.data?.nextEligibleAt
  const canVoteNow = hasExternalEligibility
    ? Boolean(canVoteNowProp)
    : (eligibility.data?.data?.canVoteNow ?? false)
  const enabled = canVote && canVoteNow && !castVote.isPending

  async function handleVote() {
    try {
      const result = await castVote.mutateAsync({
        requestId: crypto.randomUUID(),
      })
      const decision = result.data?.decision
      if (decision === 'ACCEPTED') {
        toast.success('Vote accepted')
      } else {
        toast.message(result.data?.rejectionReason ?? 'Vote not accepted')
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'COOLDOWN_ACTIVE') {
        toast.error(err.message)
        return
      }
      toast.error(err instanceof ApiError ? err.message : 'Vote failed')
    }
  }

  return (
    <div className="space-y-2 w-full">
      <Button
        size="lg"
        className="primary-action"
        disabled={!enabled}
        loading={castVote.isPending}
        onClick={handleVote}
      >
        Vote for president
      </Button>
      {nextEligibleAt ? (
        <p className="text-sm text-muted-foreground">
          Next eligible {new Date(nextEligibleAt).toLocaleString()}
        </p>
      ) : canVoteNow ? (
        <p className="text-sm text-muted-foreground">
          This vote locks for 24 hours once cast — make it count.
        </p>
      ) : null}
    </div>
  )
}
