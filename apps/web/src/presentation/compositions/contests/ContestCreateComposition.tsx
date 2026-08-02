import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'
import { useCreateContestCommand } from '@/application/commands/contest.commands'
import { useTopicsQuery } from '@/application/queries/post.queries'
import { FlowSurface } from '@/presentation/surfaces/flow/FlowSurface'
import { Input } from '@/presentation/ui/forms/Input'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { SegmentedControl } from '@/presentation/ui/forms/SegmentedControl'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { PUBLIC_VOTE_KIND_ORDER, PUBLIC_VOTE_TYPES, publicVoteType, type InternalContestKind } from '@/domain/entities/contest/contest.presentation'
import { contestPath } from '@/app/routing/voteRoutes'

type ContestKind = InternalContestKind

function localValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export function ContestCreateComposition({ defaultKind = 'OFFICE_ELECTION' }: { defaultKind?: ContestKind }) {
  usePageBreadcrumbs([{ label: 'Vote', to: '/vote' }, { label: 'Create a vote' }])
  const topics = useTopicsQuery()
  const create = useCreateContestCommand()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const requestedKind = params.get('kind') as ContestKind | null
  const [kind, setKind] = useState<ContestKind>(['OFFICE_ELECTION', 'PREFERENCE', 'AWARD', 'RANKING'].includes(requestedKind ?? '') ? requestedKind! : defaultKind)
  const [step, setStep] = useState('identity')
  const [title, setTitle] = useState('')
  const [officeTitle, setOfficeTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryTopicId, setCategoryTopicId] = useState(params.get('category') ?? '')
  const [electorateType, setElectorateType] = useState<'ALL_LOGGED_IN_USERS' | 'PARTY_MEMBERS'>('ALL_LOGGED_IN_USERS')
  const [partyId, setPartyId] = useState('')
  const [selfNomination, setSelfNomination] = useState(true)
  const [nominationStart, setNominationStart] = useState(() => localValue(new Date(Date.now() + 3_600_000)))
  const [nominationEnd, setNominationEnd] = useState(() => localValue(new Date(Date.now() + 3 * 86_400_000)))
  const [votingStart, setVotingStart] = useState(() => localValue(new Date(Date.now() + 4 * 86_400_000)))
  const [votingEnd, setVotingEnd] = useState(() => localValue(new Date(Date.now() + 7 * 86_400_000)))
  const [reviewEnd, setReviewEnd] = useState(() => localValue(new Date(Date.now() + 8 * 86_400_000)))
  const [termStart, setTermStart] = useState(() => localValue(new Date(Date.now() + 9 * 86_400_000)))
  const [termEnd, setTermEnd] = useState(() => localValue(new Date(Date.now() + 99 * 86_400_000)))
  const topicRows = topics.data?.data
  const groupId = topicRows?.find((topic) => topic.slug === 'contest-categories')?.id
  const categories = useMemo(() => topicRows?.filter((topic) => topic.parentId === groupId) ?? [], [topicRows, groupId])
  const isOffice = kind === 'OFFICE_ELECTION'

  const steps = useMemo(() => [
    {
      id: 'identity', title: 'Choose the vote type', description: 'Select how the community will make its decision.',
      canContinue: title.trim().length >= 3 && Boolean(categoryTopicId) && (!isOffice || officeTitle.trim().length >= 2),
      content: <div className="space-y-4">
        <SegmentedControl value={kind} onChange={setKind} aria-label="Vote type" options={PUBLIC_VOTE_KIND_ORDER.map((id) => ({ id, label: PUBLIC_VOTE_TYPES[id].label }))} />
        <p className="text-sm text-muted-foreground">{publicVoteType(kind).description}</p>
        <label className="block space-y-1"><span className="text-sm font-medium">Title</span><Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={isOffice ? 'Community Chair 2026' : 'Best Song of the 1960s'} /></label>
        {isOffice ? <label className="block space-y-1"><span className="text-sm font-medium">Office</span><Input value={officeTitle} onChange={(event) => setOfficeTitle(event.target.value)} placeholder="Community Chair" /></label> : null}
        <label className="block space-y-1"><span className="text-sm font-medium">Category</span><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={categoryTopicId} onChange={(event) => setCategoryTopicId(event.target.value)}><option value="">Choose a category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="block space-y-1"><span className="text-sm font-medium">Description</span><Textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} /></label>
      </div>,
    },
    {
      id: 'electorate', title: 'Choose the electorate', description: 'Voters are active logged-in users or members of one party.',
      canContinue: electorateType === 'ALL_LOGGED_IN_USERS' || Boolean(partyId.trim()),
      content: <div className="space-y-4"><SegmentedControl value={electorateType} onChange={setElectorateType} aria-label="Electorate" options={[{ id: 'ALL_LOGGED_IN_USERS', label: 'All logged-in users' }, { id: 'PARTY_MEMBERS', label: 'One party' }]} />{electorateType === 'PARTY_MEMBERS' ? <label className="block space-y-1"><span className="text-sm font-medium">Party ID</span><Input value={partyId} onChange={(event) => setPartyId(event.target.value)} /></label> : null}{isOffice ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={selfNomination} onChange={(event) => setSelfNomination(event.target.checked)} /> Allow campaign self-nomination</label> : <p className="text-sm text-muted-foreground">Seed the draft with options, then let logged-in members add more directly from the public vote page.</p>}</div>,
    },
    {
      id: 'schedule', title: 'Set the schedule', description: 'Deadlines are enforced by server time.',
      content: <div className="grid gap-4 sm:grid-cols-2">{[
        ['Options open', nominationStart, setNominationStart], ['Options close', nominationEnd, setNominationEnd],
        ['Voting opens', votingStart, setVotingStart], ['Voting closes', votingEnd, setVotingEnd], ['Review ends', reviewEnd, setReviewEnd],
        ...(isOffice ? [['Term begins', termStart, setTermStart], ['Term ends', termEnd, setTermEnd]] : []),
      ].map(([label, value, setter]) => <label key={label as string} className="block space-y-1"><span className="text-sm font-medium">{label as string}</span><Input type="datetime-local" value={value as string} onChange={(event) => (setter as (value: string) => void)(event.target.value)} /></label>)}</div>,
    },
    {
      id: 'review', title: 'Review the draft', description: 'Add at least two ballot options before publishing.',
      content: <div className="space-y-2 rounded-lg border border-border p-4 text-sm"><p className="font-semibold">{title}</p><p>{publicVoteType(kind).label}</p><p className="text-muted-foreground">{categories.find((category) => category.id === categoryTopicId)?.name}</p><p className="text-muted-foreground">{electorateType === 'ALL_LOGGED_IN_USERS' ? 'All active logged-in users' : `Party members: ${partyId}`}</p><p className="text-muted-foreground">Single choice · final ballot · results hidden until close</p></div>,
    },
  ], [title, officeTitle, description, categoryTopicId, categories, kind, isOffice, electorateType, partyId, selfNomination, nominationStart, nominationEnd, votingStart, votingEnd, reviewEnd, termStart, termEnd])

  const index = steps.findIndex((item) => item.id === step)
  async function complete() {
    try {
      const suffix = Date.now().toString(36)
      const response = await create.mutateAsync({
        kind, categoryTopicId, title: title.trim(), slug: `${slugify(title)}-${suffix}`, description: description.trim() || undefined, visibility: 'PUBLIC',
        ...(isOffice ? { officeTitle: officeTitle.trim(), officeSlug: `${slugify(officeTitle)}-${suffix}`, scopeType: electorateType === 'PARTY_MEMBERS' ? 'PARTY' as const : 'COMMUNITY' as const, scopeRefId: electorateType === 'PARTY_MEMBERS' ? partyId : undefined } : {}),
        electorateType, electoratePartyId: electorateType === 'PARTY_MEMBERS' ? partyId : undefined,
        selfNominationEnabled: isOffice && selfNomination, quorum: 1,
        nominationStartAt: new Date(nominationStart).toISOString(), nominationEndAt: new Date(nominationEnd).toISOString(),
        votingStartAt: new Date(votingStart).toISOString(), votingEndAt: new Date(votingEnd).toISOString(), reviewEndsAt: new Date(reviewEnd).toISOString(),
        ...(isOffice ? { termStartsAt: new Date(termStart).toISOString(), termEndsAt: new Date(termEnd).toISOString() } : {}),
      })
      toast.success(`${publicVoteType(kind).label} draft created`)
      navigate(contestPath(kind, response.data!.id, 'manage'))
    } catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not create this vote') }
  }

  return <FlowSurface config={{ mode: 'resumable', title: 'Create a vote', steps, completeLabel: 'Create draft' }} currentStepId={step} onBack={() => setStep(steps[index - 1]!.id)} onContinue={() => setStep(steps[index + 1]!.id)} onComplete={complete} isSubmitting={create.isPending} />
}
