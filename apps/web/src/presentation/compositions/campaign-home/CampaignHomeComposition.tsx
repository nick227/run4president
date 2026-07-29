import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FlowSurface } from '@/presentation/surfaces/flow/FlowSurface'
import { FormSurface } from '@/presentation/surfaces/form/FormSurface'
import { buildLaunchFlowConfig } from '@/presentation/entity-configs/candidate/candidate.flow'
import { buildCreateCandidateFormConfig } from '@/presentation/entity-configs/candidate/candidate.form'
import {
  useCreateCandidateCommand,
  useLaunchCandidateCommand,
  useUpdateCandidateCommand,
} from '@/application/commands/candidate.commands'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useCandidateQuery } from '@/application/queries/candidate.queries'
import {
  publicNameFromHandle,
  type CreateCandidateInput,
} from '@/domain/entities/candidate/candidate.schema'
import { Input } from '@/presentation/ui/forms/Input'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { PoliticalDirectionStep } from '@/presentation/capabilities/political-direction-step/PoliticalDirectionStep'
import { toast } from 'sonner'
import { ApiError } from '@project/sdk'

const IDENTITY_FORM_ID = 'campaign-identity'

export function CampaignHomeComposition() {
  const navigate = useNavigate()
  const me = useCurrentUserQuery()
  const campaignId = me.data?.data?.campaignId ?? null
  const existing = useCandidateQuery(campaignId ?? '')
  const createCampaign = useCreateCandidateCommand()

  const [stepId, setStepId] = useState('identity')
  const [createdId, setCreatedId] = useState<string | null>(campaignId)
  const [draftVersion, setDraftVersion] = useState<number | null>(null)
  const [slogan, setSlogan] = useState('')
  const [statement, setStatement] = useState('')
  const [statementPersisted, setStatementPersisted] = useState(false)
  const [directionReady, setDirectionReady] = useState(false)
  const [hydrated, setHydrated] = useState(false)
  const [isSavingStatement, setIsSavingStatement] = useState(false)

  const onDirectionReady = useCallback((ready: boolean) => setDirectionReady(ready), [])

  const activeId = createdId ?? campaignId ?? ''
  const updateCampaign = useUpdateCandidateCommand(activeId)
  const launchCampaign = useLaunchCandidateCommand(activeId)
  const version = draftVersion ?? existing.data?.data?.version ?? 1
  const needsIdentityForm = !activeId

  useEffect(() => {
    if (hydrated || !existing.data?.data) return
    const data = existing.data.data
    setCreatedId(data.id)
    setDraftVersion(data.version)
    setSlogan(data.slogan ?? '')
    setStatement(data.statement ?? '')
    setStatementPersisted(Boolean(data.statement?.trim()))
    setHydrated(true)
    if (data.status === 'DRAFT' && data.statement?.trim()) setStepId('direction')
    else if (data.id) setStepId('statement')
  }, [existing.data?.data, hydrated])

  const createConfig = buildCreateCandidateFormConfig()
  const statementReady = statementPersisted || statement.trim().length > 0

  async function persistStatement(): Promise<boolean> {
    if (!activeId || !statement.trim()) return false
    setIsSavingStatement(true)
    try {
      const updated = await updateCampaign.mutateAsync({
        slogan: slogan || undefined,
        statement,
        version,
      })
      if (updated.data?.version != null) setDraftVersion(updated.data.version)
      setStatementPersisted(true)
      return true
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not save statement')
      return false
    } finally {
      setIsSavingStatement(false)
    }
  }

  const flowConfig = buildLaunchFlowConfig({
    // Identity Continue is always available — form validation gates create; draft advances.
    identityReady: true,
    statementReady,
    directionReady,
    identityStep: needsIdentityForm ? (
      <FormSurface<CreateCandidateInput>
        config={{ ...createConfig, title: undefined }}
        formId={IDENTITY_FORM_ID}
        hideSubmit
        isLoading={createCampaign.isPending}
        onSubmit={async (data) => {
          try {
            const publicName =
              data.publicName?.trim() || publicNameFromHandle(data.handle)
            const result = await createCampaign.mutateAsync({
              handle: data.handle,
              publicName,
              ...(data.location ? { location: data.location } : {}),
            })
            const id = result.data?.id
            if (id) {
              setCreatedId(id)
              setDraftVersion(result.data?.version ?? 1)
              setStepId('statement')
            }
          } catch (err) {
            toast.error(err instanceof ApiError ? err.message : 'Could not create campaign')
          }
        }}
      />
    ) : (
      <p className="text-sm text-muted-foreground">
        Campaign draft ready
        {existing.data?.data ? ` (@${existing.data.data.handle})` : ''}.
      </p>
    ),
    statementStep: (
      <div className="space-y-3">
        <Input
          placeholder="Slogan"
          value={slogan}
          onChange={(e) => {
            setSlogan(e.target.value)
            setStatementPersisted(false)
          }}
          voice
        />
        <Textarea
          placeholder="Platform statement"
          value={statement}
          onChange={(e) => {
            setStatement(e.target.value)
            setStatementPersisted(false)
          }}
          rows={5}
          voice
        />
        {statementPersisted ? (
          <p className="text-xs text-muted-foreground">Statement saved. Continue when ready.</p>
        ) : (
          <p className="text-xs text-muted-foreground">Continue will save your statement.</p>
        )}
      </div>
    ),
    directionStep: <PoliticalDirectionStep onReadyChange={onDirectionReady} />,
    captureStep: (
      <div className="space-y-3 rounded-lg border p-4">
        <p className="text-sm text-muted-foreground">
          Record a short intro video for your profile (optional for now — you can add it later from Profile).
        </p>
        <ActionLink to="/compose?mode=video&to=profile" variant="outline" className="primary-action">
          Record intro video
        </ActionLink>
      </div>
    ),
  })

  const steps = flowConfig.steps
  const currentIndex = steps.findIndex((s) => s.id === stepId)

  return (
    <FlowSurface
      config={flowConfig}
      currentStepId={stepId}
      continueFormId={stepId === 'identity' && needsIdentityForm ? IDENTITY_FORM_ID : undefined}
      isSubmitting={
        launchCampaign.isPending || isSavingStatement || createCampaign.isPending
      }
      onBack={() => {
        if (currentIndex > 0) setStepId(steps[currentIndex - 1]!.id)
      }}
      onContinue={async () => {
        if (stepId === 'statement') {
          const ok = statementPersisted || (await persistStatement())
          if (!ok) return
        }
        if (currentIndex < steps.length - 1) setStepId(steps[currentIndex + 1]!.id)
      }}
      onComplete={async () => {
        if (!activeId) return
        if (!statementPersisted) {
          const ok = await persistStatement()
          if (!ok) return
        }
        try {
          await launchCampaign.mutateAsync()
          toast.success('Campaign launched')
          navigate(`/campaigns/${activeId}`)
        } catch (err) {
          toast.error(err instanceof ApiError ? err.message : 'Launch failed')
        }
      }}
    />
  )
}
