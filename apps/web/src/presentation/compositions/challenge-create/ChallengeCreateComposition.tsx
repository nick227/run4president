import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCampaigns, useCreateDebateChallenge } from '@project/sdk'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { Button } from '@/presentation/ui/forms/Button'

export function ChallengeCreateComposition() {
  const navigate = useNavigate()
  const me = useCurrentUserQuery()
  const myCampaignId = me.data?.data?.campaignId

  const campaignsQuery = useCampaigns({ status: 'ACTIVE' })
  const candidates = (campaignsQuery.data?.pages.flatMap((p) => p.data) ?? []).filter(
    (c) => c.id !== myCampaignId,
  )

  const createChallenge = useCreateDebateChallenge()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (!selectedId) return
    setError(null)
    try {
      const result = await createChallenge.mutateAsync({
        inviteeCampaignIds: [selectedId],
        format: 'ONE_ON_ONE',
      })
      const challengeId = result.data?.id
      if (challengeId) navigate(`/challenges/${challengeId}`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create challenge')
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Start a Debate</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Choose an opponent to challenge to a one-on-one debate.
        </p>
      </div>

      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}

      <div className="space-y-2">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Select opponent</h2>
        {campaignsQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading candidates…</p>
        ) : candidates.length === 0 ? (
          <p className="text-sm text-muted-foreground">No other active candidates found.</p>
        ) : (
          <ul className="space-y-1">
            {candidates.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(c.id!)}
                  className={`w-full text-left flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                    selectedId === c.id
                      ? 'bg-primary/10 ring-1 ring-primary text-foreground'
                      : 'hover:bg-accent/50 text-muted-foreground'
                  }`}
                >
                  <span className="font-medium">{c.publicName ?? c.handle ?? c.id}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Button
        onClick={handleSubmit}
        disabled={!selectedId || createChallenge.isPending}
        className="w-full"
      >
        {createChallenge.isPending ? 'Sending challenge…' : 'Send challenge'}
      </Button>
    </div>
  )
}
