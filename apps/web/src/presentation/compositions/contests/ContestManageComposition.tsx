import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'
import { useAddContestOptionCommand, useCertifyContestCommand, useContestOptionActionCommand, usePublishContestCommand, useUpdateContestCommand } from '@/application/commands/contest.commands'
import { useContestOptionsQuery, useContestQuery } from '@/application/queries/contest.queries'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { FormSurface } from '@/presentation/surfaces/form/FormSurface'
import { ContestCandidateRow } from '@/presentation/capabilities/contest-candidate/ContestCandidateRow'
import { Input } from '@/presentation/ui/forms/Input'
import { Button } from '@/presentation/ui/forms/Button'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import type { FormSectionConfig } from '@/presentation/surfaces/form/form.types'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { publicVoteType } from '@/domain/entities/contest/contest.presentation'
import { contestPath } from '@/app/routing/voteRoutes'
import { routePath } from '@/app/routing/routeManifest'

const schema = z.object({
  title: z.string().min(3).max(120), description: z.string().max(5000).optional(),
  nominationStartAt: z.string().min(1), nominationEndAt: z.string().min(1),
  votingStartAt: z.string().min(1), votingEndAt: z.string().min(1), reviewEndsAt: z.string().min(1),
  termStartsAt: z.string().optional(), termEndsAt: z.string().optional(), quorum: z.string().regex(/^\d+$/),
})
type Values = z.infer<typeof schema>

function localDateTime(value?: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

function AdmissionActions({ contestId, optionId, consentStatus, admissionStatus }: { contestId: string; optionId: string; consentStatus: string; admissionStatus: string }) {
  const action = useContestOptionActionCommand(contestId, optionId)
  if (admissionStatus !== 'PROPOSED') return null
  return <><Button size="sm" variant="outline" loading={action.isPending} onClick={() => action.mutate('reject')}>Reject</Button><Button size="sm" disabled={!['ACCEPTED', 'NOT_REQUIRED'].includes(consentStatus)} loading={action.isPending} onClick={() => action.mutate('admit')}>Admit</Button></>
}

export function ContestManageComposition({ canonicalType }: { canonicalType: 'election' | 'community' }) {
  const { contestId = '' } = useParams<{ contestId: string }>()
  const contest = useContestQuery(contestId)
  const options = useContestOptionsQuery(contestId)
  const me = useCurrentUserQuery()
  const update = useUpdateContestCommand(contestId)
  const publish = usePublishContestCommand(contestId)
  const add = useAddContestOptionCommand(contestId)
  const certify = useCertifyContestCommand(contestId)
  const [optionInput, setOptionInput] = useState('')
  const item = contest.data?.data
  usePageBreadcrumbs([
    { label: 'Vote', to: '/vote' },
    { label: item?.kind === 'OFFICE_ELECTION' ? 'Elections' : 'Community votes', to: routePath(item?.kind === 'OFFICE_ELECTION' ? 'vote.elections' : 'vote.community') },
    ...(item?.category ? [{ label: item.category.name, to: routePath('vote.election.category', { categorySlug: item.category.slug }) }] : []),
    { label: item?.title ?? 'Election', to: item ? contestPath(item.kind, contestId) : undefined },
    { label: 'Manage' },
  ])
  if (!item && !contest.isLoading) return <p>Election not found.</p>
  if (!item) return null
  if ((item.kind === 'OFFICE_ELECTION') !== (canonicalType === 'election')) return <Navigate to={contestPath(item.kind, item.id, 'manage')} replace />
  const isOffice = item.kind === 'OFFICE_ELECTION'
  const voteType = publicVoteType(item.kind)
  const isAdmin = me.data?.data?.role === 'ADMIN' || me.data?.data?.role === 'MODERATOR'
  const isCandidate = (options.data?.data ?? []).some((option) => option.campaignId === me.data?.data?.campaignId)
  const canCertify = isOffice && item.status === 'FINALIZED' && isAdmin && !item.viewer?.isCreator && !isCandidate
  if (!me.isLoading && !item.viewer?.isCreator && !isAdmin) return <p className="text-muted-foreground">You do not have permission to manage this election.</p>

  const sections: FormSectionConfig[] = [
    { id: 'identity', title: 'Details', fields: [{ name: 'title', label: 'Title', type: 'text', required: true }, { name: 'description', label: 'Description', type: 'textarea', rows: 4 }] },
    { id: 'schedule', title: 'Schedule', fields: [
      { name: 'nominationStartAt', label: 'Options open', type: 'datetime-local', required: true },
      { name: 'nominationEndAt', label: 'Options close', type: 'datetime-local', required: true },
      { name: 'votingStartAt', label: 'Voting opens', type: 'datetime-local', required: true },
      { name: 'votingEndAt', label: 'Voting closes', type: 'datetime-local', required: true },
      { name: 'reviewEndsAt', label: 'Review ends', type: 'datetime-local', required: true },
      { name: 'quorum', label: 'Minimum ballots', type: 'number', required: true },
    ] },
    ...(isOffice ? [{ id: 'term', title: 'Office term', fields: [
      { name: 'termStartsAt', label: 'Term starts', type: 'datetime-local', required: true },
      { name: 'termEndsAt', label: 'Term ends', type: 'datetime-local', required: true },
    ] } satisfies FormSectionConfig] : []),
  ]

  async function save(values: Values) {
    try {
      await update.mutateAsync({
        version: item!.version, title: values.title, description: values.description ?? null,
        nominationStartAt: new Date(values.nominationStartAt).toISOString(), nominationEndAt: new Date(values.nominationEndAt).toISOString(),
        votingStartAt: new Date(values.votingStartAt).toISOString(), votingEndAt: new Date(values.votingEndAt).toISOString(), reviewEndsAt: new Date(values.reviewEndsAt).toISOString(),
        termStartsAt: values.termStartsAt ? new Date(values.termStartsAt).toISOString() : null,
        termEndsAt: values.termEndsAt ? new Date(values.termEndsAt).toISOString() : null,
        quorum: Number(values.quorum),
      })
      toast.success('Draft saved')
    } catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not save draft') }
  }

  async function addOption() {
    try {
      await add.mutateAsync(isOffice ? { campaignId: optionInput.trim(), optionType: 'CAMPAIGN' } : { label: optionInput.trim(), optionType: 'LOCAL_ENTRY' })
      setOptionInput('')
      toast.success(isOffice ? 'Candidate proposed; consent is required' : 'Ballot option added')
    } catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not add ballot option') }
  }

  async function publishDraft() {
    try { await publish.mutateAsync(); toast.success(`${voteType.label} published and policy locked`) }
    catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not publish this vote') }
  }

  async function certifyResult() {
    try { await certify.mutateAsync(); toast.success('Result certified and office term created') }
    catch (error) { toast.error(error instanceof ApiError ? error.message : 'Could not certify result') }
  }

  return <div className="space-y-8">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div><p className="micro">Admin dashboard</p><h1 className="h1">Manage {item.title}</h1><p className="text-sm text-muted-foreground">{voteType.label} · {item.status} · version {item.version}</p></div><ActionLink to={contestPath(item.kind, contestId)} variant="outline">View public record</ActionLink></header>
    {item.status === 'DRAFT' ? <FormSurface<Values> config={{ mode: 'admin', title: 'Draft configuration', description: 'Edit the schedule and policy before publication locks them.', schema, submitLabel: 'Save draft', defaultValues: {
      title: item.title, description: item.description ?? '', nominationStartAt: localDateTime(item.nominationStartAt), nominationEndAt: localDateTime(item.nominationEndAt),
      votingStartAt: localDateTime(item.votingStartAt), votingEndAt: localDateTime(item.votingEndAt), reviewEndsAt: localDateTime(item.reviewEndsAt),
      termStartsAt: localDateTime(item.termStartsAt), termEndsAt: localDateTime(item.termEndsAt), quorum: String(item.quorum),
    }, sections }} onSubmit={save} isLoading={update.isPending} /> : null}
    <section className="space-y-4"><div><h2 className="h2">{isOffice ? 'Candidate admission' : 'Ballot options'}</h2><p className="text-sm text-muted-foreground">{isOffice ? 'Campaign-backed candidates require consent before admission.' : 'Add distinct text options for this vote. Consent is not required.'}</p></div>
      {item.status === 'DRAFT' || item.status === 'NOMINATIONS_OPEN' ? <div className="flex gap-2"><Input value={optionInput} onChange={(event) => setOptionInput(event.target.value)} placeholder={isOffice ? 'Campaign ID' : 'Option label'} /><Button onClick={addOption} disabled={!optionInput.trim()} loading={add.isPending}>Add</Button></div> : null}
      <div className="space-y-3">{(options.data?.data ?? []).map((option) => <ContestCandidateRow key={option.id} option={option} actions={<AdmissionActions contestId={contestId} optionId={option.id} consentStatus={option.consentStatus} admissionStatus={option.admissionStatus} />} />)}</div>
    </section>
    {item.status === 'DRAFT' ? <section className="rounded-lg border border-border p-4"><h2 className="h2">Publish and lock</h2><p className="mb-4 text-sm text-muted-foreground">Publishing requires at least two eligible options and a viable electorate.</p><Button onClick={publishDraft} loading={publish.isPending}>Publish {voteType.label.toLowerCase()}</Button></section> : null}
    {canCertify ? <section className="rounded-lg border border-border p-4"><h2 className="h2">Independent certification</h2><p className="mb-4 text-sm text-muted-foreground">Certification creates the office term. Creators and candidates cannot certify.</p><Button onClick={certifyResult} loading={certify.isPending}>Certify result</Button></section> : null}
    <section className="space-y-2"><h2 className="h2">Operational status</h2><dl className="grid gap-2 text-sm sm:grid-cols-2"><div><dt className="text-muted-foreground">Eligible options</dt><dd>{item.eligibleOptionCount ?? 0}</dd></div><div><dt className="text-muted-foreground">Ballots</dt><dd>{item.ballotCount ?? 0}</dd></div><div><dt className="text-muted-foreground">Voting closes</dt><dd>{new Date(item.votingEndAt).toLocaleString()}</dd></div><div><dt className="text-muted-foreground">Review ends</dt><dd>{new Date(item.reviewEndsAt).toLocaleString()}</dd></div></dl></section>
  </div>
}
