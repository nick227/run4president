import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import { SessionSurface } from '@/presentation/surfaces/session/SessionSurface'
import { buildDebateRecordConfig } from '@/presentation/entity-configs/debate/debate.record'
import { mapDebate, useDebateQuery, useDebateTranscriptQuery } from '@/application/queries/debate.queries'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import {
  useSendDebateMessage,
  useStartDebate,
  usePauseDebate,
  useCompleteDebate,
  useCancelDebate,
  useRemoveDebateMessage,
  useMuteDebateParticipant,
  useUnmuteDebateParticipant,
  useRemoveDebateParticipant,
  useSubmitDebateReaction,
  useAdvanceDebateRound,
  useStartDebateRoundTimer,
  useCastDebateAudienceVote,
  useDebateResults,
  useDebateReports,
  useRespondToDebateChallenge,
} from '@project/sdk'
import { DebateChatTimeline } from '@/presentation/capabilities/debate-chat/DebateChatTimeline'
import { DebateChatComposer } from '@/presentation/capabilities/debate-chat/DebateChatComposer'
import { Button } from '@/presentation/ui/forms/Button'

export function DebateRecordComposition() {
  const { debateId } = useParams<{ debateId: string }>()
  const query = useDebateQuery(debateId!)
  const debate = query.data?.data ? mapDebate(query.data.data) : null

  const transcriptQuery = useDebateTranscriptQuery(debateId!)
  const messages = (transcriptQuery.data?.pages.flatMap((page) => page.data) ?? []).reverse()

  const me = useCurrentUserQuery()
  const myCampaignId = me.data?.data?.campaignId
  const myRole = me.data?.data?.role

  const startMutation = useStartDebate(debateId!)
  const pauseMutation = usePauseDebate(debateId!)
  const completeMutation = useCompleteDebate(debateId!)
  const cancelMutation = useCancelDebate(debateId!)
  const sendMessageMutation = useSendDebateMessage(debateId!)
  const respondMutation = useRespondToDebateChallenge(debate?.challengeId ?? '')

  const isActive = debate ? ['LIVE', 'INTERRUPTED', 'PAUSED'].includes(debate.status) : false
  const isParticipant = debate ? debate.participants.some(
    (p) => p.campaignId === myCampaignId && p.status === 'CONFIRMED'
  ) : false
  const myParticipant = debate?.participants.find((p) => p.campaignId === myCampaignId)
  const canAccept = Boolean(
    debate?.challengeId
    && myParticipant?.status === 'INVITED'
    && ['SCHEDULED', 'LIVE', 'INTERRUPTED'].includes(debate.status),
  )
  const isCreator = Boolean(debate?.initiatorCampaignId && debate.initiatorCampaignId === myCampaignId)

  // Connect to SSE stream of events when live
  useEffect(() => {
    if (!debateId || !isActive) return

    const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
    const sseUrl = `${apiBase.replace(/\/$/, '')}/debates/${debateId}/events`
    const eventSource = new EventSource(sseUrl, { withCredentials: true })

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        if (payload.type === 'message') {
          transcriptQuery.refetch()
        } else if (payload.type === 'status') {
          query.refetch()
          transcriptQuery.refetch()
        }
      } catch (err) {
        console.error('Failed to parse SSE event data', err)
      }
    }

    eventSource.onerror = (err) => {
      console.error('SSE connection error:', err)
    }

    return () => {
      eventSource.close()
    }
  }, [debateId, isActive, transcriptQuery, query])

  const [onlineCampaigns, setOnlineCampaigns] = useState<string[]>([])
  const [timerState, setTimerState] = useState<{ currentRound: number; roundEndsAt: string | null; activeSpeakerId: string | null } | null>(null)
  const [reactions, setReactions] = useState<Record<string, number>>({})

  // Connect to SSE stream of events when live
  useEffect(() => {
    if (!debateId || !isActive) return

    const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
    const sseUrl = `${apiBase.replace(/\/$/, '')}/debates/${debateId}/events`
    const eventSource = new EventSource(sseUrl, { withCredentials: true })

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        if (payload.type === 'message') {
          transcriptQuery.refetch()
        } else if (payload.type === 'status') {
          if (payload.data?.status) {
            query.refetch()
            transcriptQuery.refetch()
          } else if (payload.data?.type === 'presence') {
            setOnlineCampaigns(prev => {
              if (payload.data.status === 'online') {
                return prev.includes(payload.data.campaignId) ? prev : [...prev, payload.data.campaignId]
              } else {
                return prev.filter(c => c !== payload.data.campaignId)
              }
            })
          } else if (payload.data?.type === 'presence_state') {
            setOnlineCampaigns(payload.data.data)
          } else if (payload.data?.type === 'reactions') {
            setReactions(prev => {
              const next = { ...prev }
              for (const [k, v] of Object.entries(payload.data.data)) {
                next[k] = (next[k] ?? 0) + (v as number)
              }
              return next
            })
          } else if (payload.data?.type === 'timer') {
            setTimerState({
              currentRound: payload.data.currentRound,
              roundEndsAt: payload.data.roundEndsAt,
              activeSpeakerId: payload.data.activeSpeakerId,
            })
          }
        } else if (payload.type === 'presence_state') {
          setOnlineCampaigns(payload.data)
        }
      } catch (err) {
        console.error('Failed to parse SSE event data', err)
      }
    }

    eventSource.onerror = (err) => {
      console.error('SSE connection error:', err)
    }

    return () => {
      eventSource.close()
    }
  }, [debateId, isActive, transcriptQuery, query])

  const deleteMessageMutation = useRemoveDebateMessage(debateId!)
  const muteParticipantMutation = useMuteDebateParticipant(debateId!)
  const unmuteParticipantMutation = useUnmuteDebateParticipant(debateId!)
  const removeParticipantMutation = useRemoveDebateParticipant(debateId!)

  const submitReactionMutation = useSubmitDebateReaction(debateId!)
  const advanceRoundMutation = useAdvanceDebateRound(debateId!)
  const startTimerMutation = useStartDebateRoundTimer(debateId!)
  const castVoteMutation = useCastDebateAudienceVote(debateId!)
  const resultsQuery = useDebateResults(debateId!)
  const reportsQuery = useDebateReports(debateId!)

  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  useEffect(() => {
    const endsAt = timerState?.roundEndsAt ?? debate?.roundEndsAt
    if (!endsAt) {
      setTimeLeft(null)
      return
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((new Date(endsAt).getTime() - Date.now()) / 1000))
      setTimeLeft(diff)
    }
    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [timerState, debate?.roundEndsAt])

  if (query.isLoading) {
    return <RecordSurface config={{ variant: 'public', title: '', sections: [] }} isLoading={true} />
  }

  if (!debate) {
    return <p className="text-muted-foreground p-4">Debate not found.</p>
  }

  const handleSend = async (text: string) => {
    await sendMessageMutation.mutateAsync({ body: text })
  };

  const handleMute = async (campaignId: string, isCurrentlyMuted: boolean) => {
    if (isCurrentlyMuted) {
      await unmuteParticipantMutation.mutateAsync(campaignId)
    } else {
      await muteParticipantMutation.mutateAsync(campaignId)
    }
  }

  const handleRemoveParticipant = async (campaignId: string) => {
    if (confirm('Are you sure you want to remove this participant from the debate?')) {
      await removeParticipantMutation.mutateAsync(campaignId)
    }
  }

  const isModerator = myRole === 'ADMIN' || myRole === 'MODERATOR'

  const currentActiveRound = timerState?.currentRound ?? debate.currentRound
  const currentActiveSpeaker = timerState?.activeSpeakerId ?? debate.activeSpeakerId
  const activeSpeakerName = debate.participants.find(p => p.campaignId === currentActiveSpeaker)?.publicName ?? 'None'

  const timerCard = (
    <div className="bg-primary/10 border border-primary/20 p-3 rounded-lg space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-primary uppercase tracking-wider">Round {currentActiveRound}</span>
        {timeLeft !== null && (
          <span className="font-bold font-mono text-sm bg-primary/20 px-2 py-0.5 rounded text-primary">
            {timeLeft}s remaining
          </span>
        )}
      </div>
      <div className="text-sm">
        <span className="text-muted-foreground">Active Speaker: </span>
        <span className="font-semibold text-foreground">{activeSpeakerName}</span>
      </div>
    </div>
  )

  const reactionButtons = (
    <div className="border-t border-border pt-4 space-y-2">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        Audience Reactions
      </h3>
      <div className="flex items-center justify-around gap-2">
        {[
          { emoji: '👏', kind: 'CLAP' },
          { emoji: '👍', kind: 'AGREE' },
          { emoji: '👎', kind: 'DISAGREE' },
        ].map(r => (
          <button
            key={r.kind}
            onClick={() => submitReactionMutation.mutate(r.kind)}
            disabled={submitReactionMutation.isPending}
            className="flex flex-col items-center justify-center bg-muted hover:bg-muted/80 p-2 rounded-lg transition-colors flex-1"
          >
            <span className="text-xl">{r.emoji}</span>
            <span className="text-[10px] font-bold font-mono mt-1 text-muted-foreground">
              {reactions[r.kind] ?? 0}
            </span>
          </button>
        ))}
      </div>
    </div>
  )

  const showVoting = ['LIVE', 'INTERRUPTED', 'COMPLETED'].includes(debate.status)

  const audienceVoting = showVoting && (
    <div className="border-t border-border pt-4 space-y-2">
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        {debate.status === 'COMPLETED' ? 'Final Outcome (Audience Vote)' : 'Cast your Vote'}
      </h3>
      {debate.status === 'COMPLETED' ? (
        <div className="space-y-1.5">
          {resultsQuery.data?.data?.map((r: any) => {
            const name = debate.participants.find(p => p.campaignId === r.campaignId)?.publicName ?? 'Unknown'
            return (
              <div key={r.campaignId} className="space-y-1">
                <div className="flex justify-between text-xs text-foreground">
                  <span>{name}</span>
                  <span className="font-semibold">{r.percentage}% ({r.votes} votes)</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div className="bg-primary h-2 rounded-full" style={{ width: `${r.percentage}%` }} />
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {debate.participants.filter(p => p.status === 'CONFIRMED').map(p => (
            <Button
              key={p.campaignId}
              size="sm"
              variant="outline"
              onClick={() => castVoteMutation.mutate(p.campaignId)}
              disabled={castVoteMutation.isPending}
            >
              Vote: {p.publicName}
            </Button>
          ))}
        </div>
      )}
    </div>
  )

  const sidebar = (
    <div className="space-y-4">
      <div className="flex gap-2">
        {debate.status === 'SCHEDULED' && isParticipant && (
          <Button onClick={() => startMutation.mutate()} disabled={startMutation.isPending}>
            Start Debate
          </Button>
        )}
        {debate.status === 'LIVE' && isModerator && (
          <Button onClick={() => pauseMutation.mutate()} disabled={pauseMutation.isPending}>
            Pause
          </Button>
        )}
        {(debate.status === 'LIVE' || debate.status === 'INTERRUPTED') && (isParticipant || isModerator) && (
          <Button onClick={() => completeMutation.mutate()} disabled={completeMutation.isPending}>
            Complete
          </Button>
        )}
      </div>

      {timerCard}

      {isModerator && debate.status !== 'COMPLETED' && (
        <div className="space-y-2 border-t border-border pt-4">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Speech Timer Controls
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {debate.participants.filter(p => p.status === 'CONFIRMED').map(p => (
              <Button
                key={p.campaignId}
                size="sm"
                variant="outline"
                onClick={() => startTimerMutation.mutate({ duration: 60, activeSpeakerId: p.campaignId })}
                disabled={startTimerMutation.isPending}
              >
                Timer: {p.publicName}
              </Button>
            ))}
          </div>
          <div className="flex gap-2 mt-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => startTimerMutation.mutate({ duration: 15, activeSpeakerId: null })}
              disabled={startTimerMutation.isPending}
              className="flex-1"
            >
              15s Warning
            </Button>
            <Button
              size="sm"
              onClick={() => advanceRoundMutation.mutate()}
              disabled={advanceRoundMutation.isPending}
              className="flex-1"
            >
              Next Round
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2 border-t border-border pt-4">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Participants presence
        </h3>
        <div className="space-y-1">
          {debate.participants.map((p) => {
            const isOnline = onlineCampaigns.includes(p.campaignId)
            return (
              <div key={p.campaignId} className="flex items-center justify-between text-xs p-1">
                <span className="text-muted-foreground">{p.publicName ?? 'Unknown'}</span>
                <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${isOnline ? 'bg-emerald-500/15 text-emerald-600' : 'bg-neutral-100 text-neutral-500'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-neutral-400'}`} />
                  {isOnline ? 'Online' : 'Offline'}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {isModerator && debate.status !== 'COMPLETED' && (
        <div className="space-y-2 border-t border-border pt-4">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Moderator Controls
          </h3>
          <div className="space-y-2">
            {debate.participants.map((p) => (
              <div key={p.campaignId} className="flex flex-col gap-1 text-xs border border-border p-2 rounded bg-muted/40">
                <span className="font-semibold text-foreground truncate max-w-[180px]">
                  {p.publicName ?? 'Unknown'}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Status: {p.status}
                </span>
                {p.status === 'CONFIRMED' && (
                  <div className="flex gap-2 mt-1">
                    <button
                      onClick={() => handleMute(p.campaignId, !!p.isMuted)}
                      className="text-primary hover:underline text-[10px] font-medium"
                    >
                      {p.isMuted ? 'Unmute' : 'Mute'}
                    </button>
                    <button
                      onClick={() => handleRemoveParticipant(p.campaignId)}
                      className="text-red-500 hover:underline text-[10px] font-medium"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {isModerator && reportsQuery.data?.data && reportsQuery.data.data.length > 0 && (
        <div className="space-y-2 border-t border-border pt-4">
          <h3 className="text-xs font-semibold text-red-500 uppercase tracking-wider">
            Reported Messages ({reportsQuery.data.data.length})
          </h3>
          <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
            {reportsQuery.data.data.map((r: any) => {
              const relatedMsg = messages.find(m => m.id === r.subjectId)
              return (
                <div key={r.id} className="text-[11px] border border-red-500/20 p-2 rounded bg-red-500/5 space-y-1">
                  <div className="flex justify-between text-red-600 font-medium">
                    <span>Category: {r.reasonCategory}</span>
                    <span>ID: {r.subjectId.slice(-4)}</span>
                  </div>
                  {relatedMsg && (
                    <p className="italic text-muted-foreground truncate">"{relatedMsg.body}"</p>
                  )}
                  <div className="flex gap-2 justify-end">
                    <button
                      onClick={() => deleteMessageMutation.mutate(r.subjectId)}
                      className="text-red-600 hover:underline font-bold text-[10px]"
                    >
                      Delete Message
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {reactionButtons}

      {showVoting && audienceVoting}
    </div>
  )

  if (isActive) {
    return (
      <SessionSurface
        config={{
          title: debate.title || `${debate.format.replaceAll('_', ' ')} debate`,
          lifecycle: debate.status === 'LIVE' ? 'active' : 'interrupted',
          sidebar,
          composer: isParticipant ? (
            <DebateChatComposer onSend={handleSend} isSending={sendMessageMutation.isPending} />
          ) : null,
        }}
        timeline={
          <DebateChatTimeline
            messages={messages}
            participants={debate.participants}
            isModerator={isModerator}
            onDeleteMessage={(msgId) => deleteMessageMutation.mutate(msgId)}
            hasNextPage={transcriptQuery.hasNextPage}
            isFetchingNextPage={transcriptQuery.isFetchingNextPage}
            onLoadMore={() => transcriptQuery.fetchNextPage()}
          />
        }
      />
    )
  }

  return (
    <div className="space-y-6">
      <RecordSurface
        config={buildDebateRecordConfig(debate)}
        isLoading={query.isLoading}
        errorMessage={query.error ? 'Could not load debate.' : null}
      />

      {debate.status === 'SCHEDULED' && isParticipant && (
        <div className="space-y-3 rounded-md border border-border p-4">
          <p className="text-sm text-muted-foreground">
            Share this URL with participants:{' '}
            <span className="font-mono text-xs text-foreground select-all">
              {window.location.origin}/debates/{debate.id}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => startMutation.mutate()} disabled={startMutation.isPending}>
              {startMutation.isPending ? 'Starting…' : 'Start debate now'}
            </Button>
            {isCreator ? (
              <Button
                variant="outline"
                onClick={() => cancelMutation.mutate()}
                disabled={cancelMutation.isPending}
              >
                Cancel debate
              </Button>
            ) : null}
          </div>
        </div>
      )}

      {canAccept && debate.challengeId ? (
        <div className="space-y-3 rounded-md border border-primary/30 bg-primary/5 p-4">
          <p className="text-sm font-medium">You have been invited to this debate.</p>
          <div className="flex gap-2">
            <Button
              onClick={() => respondMutation.mutate({ action: 'ACCEPT' })}
              disabled={respondMutation.isPending}
            >
              Accept
            </Button>
            <Button
              variant="outline"
              onClick={() => respondMutation.mutate({ action: 'DECLINE' })}
              disabled={respondMutation.isPending}
            >
              Decline
            </Button>
          </div>
        </div>
      ) : null}

      {isCreator && (debate.status === 'LIVE' || debate.status === 'INTERRUPTED') && (
        <Button
          variant="outline"
          onClick={() => cancelMutation.mutate()}
          disabled={cancelMutation.isPending}
        >
          Cancel debate
        </Button>
      )}

      {['COMPLETED', 'ARCHIVED', 'CANCELED'].includes(debate.status) && (
        <div className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">Transcript</h2>
          <DebateChatTimeline
            messages={messages}
            participants={debate.participants}
            isModerator={isModerator}
            onDeleteMessage={(msgId) => deleteMessageMutation.mutate(msgId)}
            hasNextPage={transcriptQuery.hasNextPage}
            isFetchingNextPage={transcriptQuery.isFetchingNextPage}
            onLoadMore={() => transcriptQuery.fetchNextPage()}
          />
        </div>
      )}
    </div>
  )
}
