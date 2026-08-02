import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useContestOptionsQuery, useContestQuery, useContestResultsQuery } from '@/application/queries/contest.queries'
import { useAddContestOptionCommand, useCastContestBallotCommand, useContestOptionActionCommand, useSelfNominateContestCommand } from '@/application/commands/contest.commands'
import { Input } from '@/presentation/ui/forms/Input'
import { RecordSurface } from '@/presentation/surfaces/record/RecordSurface'
import type { RecordConfig } from '@/presentation/surfaces/record/record.types'
import { ContestCandidateRow } from '@/presentation/capabilities/contest-candidate/ContestCandidateRow'
import { ElectionResultRow } from '@/presentation/capabilities/election-results/ElectionResultRow'
import { VoteResponseOverlay } from '@/presentation/surfaces/vote-response-overlay/VoteResponseOverlay'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { Badge } from '@/presentation/ui/layout/Badge'
import { EmptyState } from '@/presentation/ui/feedback/EmptyState'
import { Button } from '@/presentation/ui/forms/Button'
import { humanizeEnumLabel } from '@/lib/formatRelativeTime'
import { useCandidateDirectoryQuery } from '@/application/queries/candidate.queries'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { publicVoteType } from '@/domain/entities/contest/contest.presentation'
import { contestPath } from '@/app/routing/voteRoutes'
import { routePath } from '@/app/routing/routeManifest'
import { useCanonicalRoute } from '@/app/routing/useCanonicalRoute'

function formatDate(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

function CandidateActions({ contestId, optionId, isMine, consentStatus, admissionStatus }: {
  contestId: string
  optionId: string
  isMine: boolean
  consentStatus: string
  admissionStatus: string
}) {
  const action = useContestOptionActionCommand(contestId, optionId)
  if (!isMine) return null
  if (consentStatus === 'PENDING') {
    return (
      <>
        <Button size="sm" variant="outline" loading={action.isPending} onClick={() => action.mutate('decline')}>Decline</Button>
        <Button size="sm" loading={action.isPending} onClick={() => action.mutate('consent')}>Accept candidacy</Button>
      </>
    )
  }
  if (admissionStatus === 'ELIGIBLE') {
    return <Button size="sm" variant="outline" loading={action.isPending} onClick={() => action.mutate('withdraw')}>Withdraw</Button>
  }
  return null
}

export function ContestRecordComposition({ canonicalType }: { canonicalType: 'election' | 'community' }) {
  const { contestId = '' } = useParams<{ contestId: string }>()
  const contest = useContestQuery(contestId)
  const options = useContestOptionsQuery(contestId)
  const results = useContestResultsQuery(contestId)
  const me = useCurrentUserQuery()
  const cast = useCastContestBallotCommand(contestId)
  const selfNominate = useSelfNominateContestCommand(contestId)
  const addOption = useAddContestOptionCommand(contestId)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [nomination, setNomination] = useState('')
  const [candidateSearch, setCandidateSearch] = useState('')
  const candidateDirectory = useCandidateDirectoryQuery({ q: candidateSearch.trim() || undefined, status: 'ACTIVE' })

  const item = contest.data?.data
  const voteType = item ? publicVoteType(item.kind) : null
  const expectedOffice = canonicalType === 'election'
  const canonicalMatches = Boolean(item && (item.kind === 'OFFICE_ELECTION') === expectedOffice)
  useCanonicalRoute(expectedOffice ? 'vote.election.record' : 'vote.community.record', { contestId }, canonicalMatches)
  usePageBreadcrumbs([
    { label: 'Vote', to: '/vote' },
    { label: item?.kind === 'OFFICE_ELECTION' ? 'Elections' : 'Community votes', to: routePath(item?.kind === 'OFFICE_ELECTION' ? 'vote.elections' : 'vote.community') },
    ...(item?.category ? [{ label: item.category.name, to: routePath('vote.election.category', { categorySlug: item.category.slug }) }] : []),
    { label: item?.title ?? 'Election' },
  ])
  if (!item && !contest.isLoading) return <p className="text-muted-foreground">Election not found.</p>
  if (item && !canonicalMatches) return <Navigate to={contestPath(item.kind, item.id)} replace />

  const optionRows = options.data?.data ?? []
  const canVote = Boolean(item?.viewer?.canVote)
  const selected = optionRows.find((option) => option.id === selectedId)
  const resultData = results.data?.data
  const isAuthenticated = Boolean(me.data?.data)
  const signInHref = item
    ? `/login?returnTo=${encodeURIComponent(contestPath(item.kind, item.id))}`
    : '/login'
  const isAdmin = me.data?.data?.role === 'ADMIN' || me.data?.data?.role === 'MODERATOR'
  const alreadyCandidate = optionRows.some((option) => option.campaignId === me.data?.data?.campaignId)
  const candidateMatches = candidateSearch.trim().length >= 2
    ? (candidateDirectory.data?.pages.flatMap((page) => page.data) ?? []).filter((candidate) => !optionRows.some((option) => option.campaignId === candidate.id)).slice(0, 5)
    : []

  async function nominateMyself() {
    try {
      await selfNominate.mutateAsync()
      toast.success('Your campaign was submitted for admission')
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Could not self-nominate')
    }
  }

  async function confirmVote() {
    if (!selectedId) return
    try {
      await cast.mutateAsync(selectedId)
      setConfirming(false)
      toast.success('Your final ballot was recorded')
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Could not cast ballot')
    }
  }

  async function nominateOption() {
    try {
      await addOption.mutateAsync({ optionType: 'LOCAL_ENTRY', label: nomination.trim() })
      setNomination('')
      toast.success('The option was added to this election')
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Could not submit this option')
    }
  }

  async function nominateCampaign(campaignId: string, name: string) {
    try {
      await addOption.mutateAsync({ optionType: 'CAMPAIGN', campaignId, source: 'THIRD_PARTY' })
      setCandidateSearch('')
      toast.success(`${name} was nominated${campaignId === me.data?.data?.campaignId ? '' : ' and must consent'}`)
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Could not nominate this campaign')
    }
  }

  const sections: RecordConfig['sections'] = item ? [
    {
      id: 'overview',
      title: `About this ${voteType?.label.toLowerCase() ?? 'vote'}`,
      content: <div className="space-y-4"><p className="max-w-3xl text-sm leading-6 text-muted-foreground">{item.description ?? `A community-created ${voteType?.label.toLowerCase() ?? 'vote'} using one final, single-choice ballot per eligible voter.`}</p><dl className="grid gap-3 text-sm sm:grid-cols-3"><div><dt className="text-muted-foreground">Category</dt><dd className="font-medium">{item.category.name}</dd></div><div><dt className="text-muted-foreground">Ballot field</dt><dd className="font-medium">{item.eligibleOptionCount ?? 0} {voteType?.optionPluralLabel}</dd></div><div><dt className="text-muted-foreground">Participation</dt><dd className="font-medium">{item.ballotCount ?? 0} ballots</dd></div></dl></div>,
    },
    {
      id: 'schedule',
      title: 'Schedule',
      content: (
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-foreground">Nominations</dt><dd>{formatDate(item.nominationStartAt)} – {formatDate(item.nominationEndAt)}</dd></div>
          <div><dt className="text-muted-foreground">Voting</dt><dd>{formatDate(item.votingStartAt)} – {formatDate(item.votingEndAt)}</dd></div>
        </dl>
      ),
    },
    {
      id: 'rules',
      title: 'Rules and electorate',
      content: (
        <ul className="space-y-1 text-sm text-muted-foreground">
          <li>Community-created and non-official</li>
          <li>{humanizeEnumLabel(item.electorateType)}</li>
          <li>Single choice · one final ballot · no revisions</li>
          <li>Quorum: {item.quorum}</li>
          <li>Results hidden until voting closes</li>
        </ul>
      ),
    },
    {
      id: 'candidates',
      title: item.kind === 'OFFICE_ELECTION' ? 'Candidates' : 'Ballot options',
      content: options.isLoading ? <p className="text-sm text-muted-foreground">Loading ballot options…</p> : (
        <div className="space-y-3">
          {item.kind === 'OFFICE_ELECTION' && ['NOMINATIONS_OPEN', 'OPEN'].includes(item.status) && item.selfNominationEnabled && me.data?.data?.campaignId && !alreadyCandidate && !item.viewer?.isCreator ? (
            <Button variant="outline" loading={selfNominate.isPending} onClick={nominateMyself}>Nominate my campaign</Button>
          ) : null}
          {item.kind === 'OFFICE_ELECTION' && ['NOMINATIONS_OPEN', 'OPEN'].includes(item.status) && isAuthenticated ? <div className="rounded-lg border border-border bg-muted/30 p-4"><h3 className="font-medium">Add a candidate</h3><p className="mb-3 text-sm text-muted-foreground">Search active campaigns. A campaign nominated by someone else must accept before it becomes votable.</p><Input value={candidateSearch} onChange={(event) => setCandidateSearch(event.target.value)} placeholder="Search campaign name or handle" />{candidateSearch.trim().length >= 2 ? <div className="mt-2 divide-y divide-border rounded-md border border-border bg-background">{candidateMatches.length ? candidateMatches.map((candidate) => <div key={candidate.id} className="flex items-center justify-between gap-3 p-3"><div><p className="text-sm font-medium">{candidate.publicName}</p><p className="text-xs text-muted-foreground">@{candidate.handle}</p></div><Button size="sm" variant="outline" loading={addOption.isPending} onClick={() => nominateCampaign(candidate.id, candidate.publicName)}>Nominate</Button></div>) : <p className="p-3 text-sm text-muted-foreground">No matching active campaigns.</p>}</div> : null}</div> : null}
          {item.kind !== 'OFFICE_ELECTION' && ['NOMINATIONS_OPEN', 'OPEN'].includes(item.status) && isAuthenticated ? <div className="rounded-lg border border-border bg-muted/30 p-4"><h3 className="font-medium">Add another option</h3><p className="mb-3 text-sm text-muted-foreground">Public elections accept distinct options directly while voting is open.</p><div className="flex gap-2"><Input value={nomination} onChange={(event) => setNomination(event.target.value)} placeholder="Option name" /><Button variant="outline" disabled={!nomination.trim()} loading={addOption.isPending} onClick={nominateOption}>Add option</Button></div></div> : null}
          {['NOMINATIONS_OPEN', 'OPEN'].includes(item.status) && !isAuthenticated ? <div className="rounded-lg border border-border bg-muted/30 p-4"><p className="mb-3 text-sm text-muted-foreground">Sign in to nominate {item.kind === 'OFFICE_ELECTION' ? 'a candidate' : 'an option'}.</p><ActionLink to={signInHref} variant="outline">Sign in to nominate</ActionLink></div> : null}
          {optionRows.length === 0 ? <EmptyState title="No ballot options yet" /> : null}
          {optionRows.map((option) => (
            <ContestCandidateRow
              key={option.id}
              option={option}
              selected={selectedId === option.id}
              canSelect={canVote && option.admissionStatus === 'ELIGIBLE' && ['ACCEPTED', 'NOT_REQUIRED'].includes(option.consentStatus)}
              onSelect={() => setSelectedId(option.id)}
              actions={<CandidateActions contestId={contestId} optionId={option.id} isMine={option.campaignId === me.data?.data?.campaignId} consentStatus={option.consentStatus} admissionStatus={option.admissionStatus} />}
            />
          ))}
          {canVote && selectedId ? <Button size="lg" className="w-full" onClick={() => setConfirming(true)}>Review ballot</Button> : null}
          {item.status === 'OPEN' && !isAuthenticated ? <ActionLink to={signInHref} size="lg" className="w-full">Sign in to vote</ActionLink> : null}
          {item.viewer?.hasVoted ? <p className="rounded-md bg-muted p-3 text-sm">Your final ballot has been recorded.</p> : null}
        </div>
      ),
    },
    {
      id: 'results',
      title: 'Results',
      content: !resultData?.visible ? <p className="text-sm text-muted-foreground">Results remain hidden until voting closes.</p> : !resultData.rows?.length ? <EmptyState title="No finalized result" /> : (
        <div className="space-y-1">
          {resultData.rows.map((row) => <ElectionResultRow key={row.contestOptionId} campaignId={row.campaignId} label={row.label} voteCount={row.voteCount} rank={row.rank} />)}
          <p className="pt-2 text-xs text-muted-foreground">{resultData.ballotsCast} ballots · {resultData.quorumMet === false ? 'Quorum not met' : humanizeEnumLabel(resultData.status)}</p>
        </div>
      ),
    },
  ] : []

  const config: RecordConfig = item ? {
    variant: item.status === 'CERTIFIED' ? 'archived' : 'public',
    title: item.title,
    subtitle: `${item.office?.title ?? voteType?.label ?? 'Vote'} · ${item.category.name} · Community-created`,
    headerActions: (
      <div className="flex flex-wrap gap-2">
        <Badge tone={item.status === 'OPEN' ? 'success' : 'muted'}>{humanizeEnumLabel(item.status)}</Badge>
        {item.viewer?.isCreator || isAdmin ? <ActionLink to={contestPath(item.kind, item.id, 'manage')} variant="outline">Manage</ActionLink> : null}
      </div>
    ),
    sections,
  } : { variant: 'public', title: '', sections: [] }

  return (
    <>
      <RecordSurface config={config} isLoading={contest.isLoading} errorMessage={contest.error ? 'Could not load this election.' : null} />
      <VoteResponseOverlay
        open={confirming}
        title={`Vote for ${selected?.label ?? 'candidate'}`}
        description={item?.office ? `For ${item.office.title}` : `In ${item?.title ?? 'this vote'}`}
        isSubmitting={cast.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={confirmVote}
      />
    </>
  )
}
