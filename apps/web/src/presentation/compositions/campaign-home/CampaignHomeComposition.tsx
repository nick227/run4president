import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { FormSurface } from '@/presentation/surfaces/form/FormSurface'
import { buildLaunchCampaignFormConfig } from '@/presentation/entity-configs/candidate/candidate.form'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useCandidateQuery } from '@/application/queries/candidate.queries'
import type { LaunchCampaignFormInput } from '@/domain/entities/candidate/candidate.schema'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import { PoliticalDirectionStep } from '@/presentation/capabilities/political-direction-step/PoliticalDirectionStep'
import { ApiError, getApiClient, throwApiError } from '@project/sdk'
import { toast } from 'sonner'

export function CampaignHomeComposition() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const me = useCurrentUserQuery()
  const campaignId = me.data?.data?.campaignId ?? null
  const existing = useCandidateQuery(campaignId ?? '')

  const [hydrated, setHydrated] = useState(false)
  const [defaults, setDefaults] = useState<Partial<LaunchCampaignFormInput>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const draftId = campaignId ?? existing.data?.data?.id ?? null
  const draftVersion = existing.data?.data?.version ?? 1

  useEffect(() => {
    if (hydrated || !existing.data?.data) return
    const data = existing.data.data
    setDefaults({
      publicName: data.publicName,
      location: data.location ?? undefined,
      slogan: data.slogan ?? undefined,
      statement: data.statement ?? undefined,
    })
    setHydrated(true)
  }, [existing.data?.data, hydrated])

  const config = {
    ...buildLaunchCampaignFormConfig(),
    submitLabel: draftId ? 'Launch campaign' : 'Create campaign',
    defaultValues: defaults,
  }

  async function onSubmit(data: LaunchCampaignFormInput) {
    setIsSubmitting(true)
    const client = getApiClient()
    try {
      let id = draftId
      let version = draftVersion

      if (!id) {
        const { data: created, error, response } = await client.POST('/campaigns', {
          body: {
            publicName: data.publicName,
            ...(data.location ? { location: data.location } : {}),
          },
        })
        if (error) throwApiError(response.status, error)
        id = created?.data?.id ?? null
        version = created?.data?.version ?? 1
        if (!id) throw new Error('Campaign create returned no id')
        await queryClient.invalidateQueries({ queryKey: ['me'] })
      }

      const { data: updated, error: updateError, response: updateRes } = await client.PATCH(
        '/campaigns/{campaignId}',
        {
          params: { path: { campaignId: id } },
          body: {
            version,
            publicName: data.publicName,
            location: data.location || undefined,
            slogan: data.slogan || undefined,
            statement: data.statement || undefined,
          },
        },
      )
      if (updateError) throwApiError(updateRes.status, updateError)
      version = updated?.data?.version ?? version + 1

      const { error: launchError, response: launchRes } = await client.POST(
        '/campaigns/{campaignId}/launch',
        { params: { path: { campaignId: id } } },
      )
      if (launchError) throwApiError(launchRes.status, launchError)

      await queryClient.invalidateQueries({ queryKey: ['me'] })
      await queryClient.invalidateQueries({ queryKey: ['campaign', id] })
      toast.success('Campaign launched')
      navigate(`/campaigns/${id}`)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not create campaign')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Wait for draft hydration so the name field is editable with real values.
  if (campaignId && !hydrated && existing.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading your draft…</p>
  }

  return (
    <FormSurface<LaunchCampaignFormInput>
      key={draftId ?? 'new'}
      config={config}
      isLoading={isSubmitting}
      onSubmit={onSubmit}
      footer={
        <div className="space-y-8 pt-2">
          <section className="space-y-3">
            <h2 className="text-sm font-medium">Political direction</h2>
            <PoliticalDirectionStep />
          </section>
          <section className="space-y-3 rounded-lg border p-4">
            <h2 className="text-sm font-medium">Intro video</h2>
            <p className="text-sm text-muted-foreground">
              Optional — you can record a short intro later from your profile.
            </p>
            <ActionLink to="/compose?mode=video&to=profile" variant="outline" className="primary-action">
              Record intro video
            </ActionLink>
          </section>
        </div>
      }
    />
  )
}
