import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCampaigns, useCreateDebateChallenge } from '@project/sdk'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { Button } from '@/presentation/ui/forms/Button'

const DURATIONS = [15, 30, 45, 60, 90, 120] as const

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
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [durationMinutes, setDurationMinutes] = useState(30)
  const [mode, setMode] = useState<'instant' | 'scheduled'>('instant')
  const [scheduledAt, setScheduledAt] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (!selectedId || !title.trim()) return
    setError(null)
    try {
      const result = await createChallenge.mutateAsync({
        inviteeCampaignIds: [selectedId],
        title: title.trim(),
        description: description.trim() || undefined,
        durationMinutes,
        format: 'ONE_ON_ONE',
        ...(mode === 'scheduled' && scheduledAt
          ? { proposedAt: new Date(scheduledAt).toISOString() }
          : {}),
      })
      const debateId = result.data?.debateId
      if (debateId) navigate(`/debates/${debateId}`)
      else if (result.data?.id) navigate(`/challenges/${result.data.id}`)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create debate')
    }
  }

  const canSubmit = Boolean(selectedId && title.trim() && (mode === 'instant' || scheduledAt))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Start a Debate</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Create an instant or scheduled debate and invite an opponent. Sending invites them and opens the debate page.
        </p>
      </div>

      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}

      <label className="block space-y-1.5">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Title</span>
        <input
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Climate and energy policy"
          maxLength={200}
          required
        />
      </label>

      <label className="block space-y-1.5">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Description</span>
        <textarea
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm min-h-[80px]"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional framing for participants and audience"
          maxLength={2000}
        />
      </label>

      <div className="space-y-2">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Length</span>
        <div className="flex flex-wrap gap-2">
          {DURATIONS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setDurationMinutes(m)}
              className={`rounded-md px-3 py-1.5 text-sm ${
                durationMinutes === m
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-accent/50 text-muted-foreground hover:bg-accent'
              }`}
            >
              {m} min
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">When</span>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('instant')}
            className={`rounded-md px-3 py-1.5 text-sm ${
              mode === 'instant' ? 'bg-primary text-primary-foreground' : 'bg-accent/50 text-muted-foreground'
            }`}
          >
            Start now
          </button>
          <button
            type="button"
            onClick={() => setMode('scheduled')}
            className={`rounded-md px-3 py-1.5 text-sm ${
              mode === 'scheduled' ? 'bg-primary text-primary-foreground' : 'bg-accent/50 text-muted-foreground'
            }`}
          >
            Schedule
          </button>
        </div>
        {mode === 'scheduled' ? (
          <input
            type="datetime-local"
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            value={scheduledAt}
            onChange={(e) => setScheduledAt(e.target.value)}
          />
        ) : null}
      </div>

      <div className="space-y-2">
        <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Opponent</h2>
        {campaignsQuery.isLoading ? (
          <p className="text-sm text-muted-foreground">Loading candidates…</p>
        ) : candidates.length === 0 ? (
          <p className="text-sm text-muted-foreground">No other active candidates found.</p>
        ) : (
          <ul className="space-y-1 max-h-64 overflow-y-auto">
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
        disabled={!canSubmit || createChallenge.isPending}
        className="w-full"
      >
        {createChallenge.isPending
          ? 'Creating…'
          : mode === 'instant'
            ? 'Start debate & invite'
            : 'Schedule debate & invite'}
      </Button>
    </div>
  )
}
