import { useParams, Link, useNavigate } from 'react-router-dom'
import { useDebateChallenge, useRespondToDebateChallenge } from '@project/sdk'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { Button } from '@/presentation/ui/forms/Button'
import { Badge } from '@/presentation/ui/layout/Badge'

function inviteeStatusTone(status: string): 'success' | 'warning' | 'muted' | 'default' {
  if (status === 'ACCEPTED') return 'success'
  if (status === 'DECLINED') return 'muted'
  return 'warning'
}

export function ChallengeRecordComposition() {
  const { challengeId } = useParams<{ challengeId: string }>()
  const query = useDebateChallenge(challengeId!)
  const navigate = useNavigate()
  const me = useCurrentUserQuery()
  const myCampaignId = me.data?.data?.campaignId
  const respond = useRespondToDebateChallenge(challengeId!)
  const challenge = query.data?.data

  if (query.isLoading) return <p className="text-sm text-muted-foreground p-4">Loading…</p>
  if (!challenge) return <p className="text-sm text-muted-foreground p-4">Challenge not found.</p>

  const isInitiator = challenge.initiatorCampaignId === myCampaignId
  const myInvitee = challenge.invitees?.find((i) => i.campaignId === myCampaignId)
  const canRespond = myInvitee?.status === 'INVITED' && (challenge.status === 'SENT' || challenge.status === 'COUNTERED')

  async function handleRespond(action: 'ACCEPT' | 'DECLINE') {
    await respond.mutateAsync({ action })
    query.refetch()
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Debate Challenge</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {isInitiator ? 'You sent this challenge.' : 'You were invited to debate.'}
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Status</span>
          <Badge tone={challenge.status === 'CONVERTED' ? 'success' : challenge.status === 'DECLINED' ? 'muted' : 'warning'}>
            {challenge.status?.toLowerCase()}
          </Badge>
        </div>
        {challenge.proposedAt ? (
          <p className="text-sm text-muted-foreground">
            Proposed: {new Date(challenge.proposedAt).toLocaleString()}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Participants</h2>
        <ul className="space-y-1.5">
          <li className="flex items-center justify-between text-sm">
            <span className="font-medium">Initiator</span>
            <Link to={`/campaigns/${challenge.initiatorCampaignId}`} className="text-primary hover:underline text-xs">
              {challenge.initiatorCampaignId.slice(-6)}
            </Link>
          </li>
          {challenge.invitees?.map((inv) => (
            <li key={inv.campaignId} className="flex items-center justify-between text-sm">
              <Link to={`/campaigns/${inv.campaignId}`} className="text-primary hover:underline">
                {inv.campaignId?.slice(-6)}
              </Link>
              <Badge tone={inviteeStatusTone(inv.status ?? 'INVITED')}>
                {inv.status?.toLowerCase()}
              </Badge>
            </li>
          ))}
        </ul>
      </div>

      {canRespond ? (
        <div className="flex gap-3">
          <Button onClick={() => handleRespond('ACCEPT')} disabled={respond.isPending}>
            Accept
          </Button>
          <Button variant="outline" onClick={() => handleRespond('DECLINE')} disabled={respond.isPending}>
            Decline
          </Button>
        </div>
      ) : null}

      {challenge.status === 'CONVERTED' && challenge.debateId ? (
        <Button variant="default" onClick={() => navigate(`/debates/${challenge.debateId}`)}>
          Go to debate
        </Button>
      ) : null}
    </div>
  )
}
