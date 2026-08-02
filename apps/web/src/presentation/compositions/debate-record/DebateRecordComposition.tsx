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
  useCastDebateAudienceVote,
  useDebateResults,
  useDebateReports,
  useRespondToDebateChallenge,
} from '@project/sdk'
import { ChatTimeline } from '@/presentation/capabilities/chat/ChatTimeline'
import { ChatComposer } from '@/presentation/capabilities/chat/ChatComposer'
import { DebateParticipantsStrip } from '@/presentation/capabilities/debate-session/DebateParticipantsStrip'
import { DebateAudienceControls } from '@/presentation/capabilities/debate-session/DebateAudienceControls'
import { DebateAudienceSummary } from '@/presentation/capabilities/debate-session/DebateAudienceSummary'
import { DebateModeratorToolbar } from '@/presentation/capabilities/debate-session/DebateModeratorToolbar'
import { ShareButton } from '@/presentation/capabilities/share/ShareButton'
import { Card, CardContent } from '@/presentation/ui/layout/Card'
import { Button } from '@/presentation/ui/forms/Button'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'

export function DebateRecordComposition() {
  const { debateId } = useParams<{ debateId: string }>()
  const query = useDebateQuery(debateId!)
  const debate = query.data?.data ? mapDebate(query.data.data) : null
  usePageBreadcrumbs([
    { label: 'Discover', to: '/discover' },
    { label: 'Debates', to: '/discover/debates' },
    { label: debate?.title || 'Debate' },
  ])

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

  const isActive = debate ? ['LIVE', 'INTERRUPTED'].includes(debate.status) : false
  // A confirmed participant is a debater; everyone else watching is the
  // audience (this includes moderators — they get their own toolbar below,
  // not the audience's reaction/vote controls).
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
  const isModerator = myRole === 'ADMIN' || myRole === 'MODERATOR'

  const [onlineCampaigns, setOnlineCampaigns] = useState<string[]>([])
  const [reactions, setReactions] = useState<Record<string, number>>({})
  const [reactionsHydrated, setReactionsHydrated] = useState(false)
  const [viewerCount, setViewerCount] = useState(0)

  // The server keeps a durable running total (Debate.reactionCounts) — hydrate
  // from it once on load so a viewer who joins mid-debate sees the real
  // count instead of starting from zero. Every reaction after that arrives
  // exactly once via SSE and is added on top, so this never double-counts.
  useEffect(() => {
    if (!reactionsHydrated && debate) {
      setReactions(debate.reactionCounts)
      setReactionsHydrated(true)
    }
  }, [debate, reactionsHydrated])

  // Single SSE connection for live status/presence/reaction updates.
  useEffect(() => {
    if (!debateId || !isActive) return

    const apiBase = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
    const sseUrl = `${apiBase.replace(/\/$/, '')}/debates/${debateId}/events`
    const eventSource = new EventSource(sseUrl, { withCredentials: true })

    eventSource.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data)
        if (payload.type === 'viewer_count') {
          setViewerCount(payload.count)
        } else if (payload.type === 'message') {
          transcriptQuery.refetch()
        } else if (payload.type === 'status') {
          if (payload.data?.status) {
            query.refetch()
            transcriptQuery.refetch()
          } else if (payload.data?.type === 'viewer_count') {
            setViewerCount(payload.data.count)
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
  const castVoteMutation = useCastDebateAudienceVote(debateId!)
  const resultsQuery = useDebateResults(debateId!)
  const reportsQuery = useDebateReports(debateId!)

  if (query.isLoading) {
    return <RecordSurface config={{ variant: 'public', title: '', sections: [] }} isLoading={true} />
  }

  if (!debate) {
    return <p className="p-4 text-muted-foreground">Debate not found.</p>
  }

  const shareUrl = `${window.location.origin}/debates/${debate.id}`
  const shareTitle = debate.title || 'A live debate'

  const resolveSenderName = (senderId: string) =>
    debate.participants.find((p) => p.ownerId === senderId)?.publicName ?? 'System'

  const handleSend = async ({ text, attachmentMediaId }: { text: string; attachmentMediaId?: string }) => {
    await sendMessageMutation.mutateAsync({ body: text, attachmentMediaId })
  }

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

  const showVoting = ['LIVE', 'INTERRUPTED', 'COMPLETED'].includes(debate.status)
  const reports = reportsQuery.data?.data ?? []

  const headerAction = (
    <div className="flex gap-2">
      <ShareButton title={shareTitle} text="Watch and react live." url={shareUrl} />
      {debate.status === 'LIVE' && isModerator ? (
        <Button size="sm" variant="outline" onClick={() => pauseMutation.mutate()} loading={pauseMutation.isPending}>
          Pause
        </Button>
      ) : null}
      {(debate.status === 'LIVE' || debate.status === 'INTERRUPTED') && (isParticipant || isModerator) ? (
        <Button size="sm" variant="outline" onClick={() => completeMutation.mutate()} loading={completeMutation.isPending}>
          End debate
        </Button>
      ) : null}
    </div>
  )

  if (isActive) {
    return (
      <SessionSurface
        config={{
          title: debate.title || `${debate.format.replaceAll('_', ' ')} debate`,
          lifecycle: debate.status === 'LIVE' ? 'active' : 'interrupted',
          headerAction,
          // Debaters get rapid chat plus a read-only summary of how the
          // audience is reacting/voting — never the audience's own
          // controls. Audience (and moderators, who aren't debating either)
          // get the interactive reaction/vote panel. Moderators additionally
          // get their own collapsed toolbar.
          footer: (
            <>
              {isParticipant && showVoting ? (
                <DebateAudienceSummary
                  participants={debate.participants}
                  reactions={reactions}
                  results={resultsQuery.data?.data}
                  viewerCount={viewerCount}
                />
              ) : null}
              {!isParticipant && showVoting ? (
                <DebateAudienceControls
                  isFinal={debate.status === 'COMPLETED'}
                  participants={debate.participants}
                  reactions={reactions}
                  onReact={(kind) => submitReactionMutation.mutate(kind)}
                  isReacting={submitReactionMutation.isPending}
                  results={resultsQuery.data?.data}
                  onVote={(campaignId) => castVoteMutation.mutate(campaignId)}
                  isVoting={castVoteMutation.isPending}
                  viewerCount={viewerCount}
                />
              ) : null}
              {isModerator ? (
                <DebateModeratorToolbar
                  participants={debate.participants}
                  onToggleMute={handleMute}
                  onRemove={handleRemoveParticipant}
                  reports={reports}
                  messages={messages}
                  onDeleteMessage={(messageId) => deleteMessageMutation.mutate(messageId)}
                />
              ) : null}
            </>
          ),
          composer: isParticipant ? (
            <ChatComposer onSend={handleSend} isSending={sendMessageMutation.isPending} placeholder="Compose your statement or rebuttal…" sendLabel="Send statement" />
          ) : null,
        }}
        timeline={
          <>
            <DebateParticipantsStrip participants={debate.participants} onlineCampaigns={onlineCampaigns} />
            <ChatTimeline
              messages={messages}
              resolveSenderName={resolveSenderName}
              variant="live"
              hasNextPage={transcriptQuery.hasNextPage}
              isFetchingNextPage={transcriptQuery.isFetchingNextPage}
              onLoadMore={() => transcriptQuery.fetchNextPage()}
              emptyLabel="No statements have been made yet in this debate."
            />
          </>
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
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="space-y-3 pt-4">
            <p className="text-sm font-medium">Invite your opponent and audience</p>
            <p className="select-all rounded-md border border-border bg-surface px-3 py-2 font-mono text-xs text-foreground">
              {shareUrl}
            </p>
            <div className="flex flex-wrap gap-2">
              <ShareButton title={shareTitle} text="Join my debate." url={shareUrl} variant="default" label="Invite" />
              <Button onClick={() => startMutation.mutate()} loading={startMutation.isPending} className="primary-action">
                Start debate now
              </Button>
              {isCreator ? (
                <Button variant="outline" onClick={() => cancelMutation.mutate()} loading={cancelMutation.isPending} className="primary-action">
                  Cancel debate
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      )}

      {canAccept && debate.challengeId ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="space-y-3 pt-4">
            <p className="text-sm font-medium">You have been invited to this debate.</p>
            <div className="flex gap-2">
              <Button onClick={() => respondMutation.mutate({ action: 'ACCEPT' })} loading={respondMutation.isPending}>
                Accept
              </Button>
              <Button variant="outline" onClick={() => respondMutation.mutate({ action: 'DECLINE' })} loading={respondMutation.isPending}>
                Decline
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {isCreator && (debate.status === 'LIVE' || debate.status === 'INTERRUPTED') && (
        <Button variant="outline" onClick={() => cancelMutation.mutate()} loading={cancelMutation.isPending}>
          Cancel debate
        </Button>
      )}

      {['COMPLETED', 'ARCHIVED', 'CANCELED'].includes(debate.status) && (
        <div className="space-y-2">
          <h2 className="h2">Transcript</h2>
          <ChatTimeline
            messages={messages}
            resolveSenderName={resolveSenderName}
            hasNextPage={transcriptQuery.hasNextPage}
            isFetchingNextPage={transcriptQuery.isFetchingNextPage}
            onLoadMore={() => transcriptQuery.fetchNextPage()}
            emptyLabel="No statements were made in this debate."
          />
        </div>
      )}
    </div>
  )
}
