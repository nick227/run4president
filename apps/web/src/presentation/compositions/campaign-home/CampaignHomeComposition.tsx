import { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { FormSurface } from '@/presentation/surfaces/form/FormSurface'
import { buildLaunchCampaignFormConfig } from '@/presentation/entity-configs/candidate/candidate.form'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useCandidateQuery } from '@/application/queries/candidate.queries'
import {
  useRemoveMediaCommand,
  useUploadMediaCommand,
} from '@/application/commands/media.commands'
import type { LaunchCampaignFormInput } from '@/domain/entities/candidate/candidate.schema'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'
import {
  PoliticalDirectionStep,
  type PoliticalDirectionStepHandle,
} from '@/presentation/capabilities/political-direction-step/PoliticalDirectionStep'
import {
  imageDimensions,
  PortraitUploadField,
} from '@/presentation/capabilities/portrait-upload/PortraitUploadField'
import { ApiError, getApiClient, throwApiError } from '@project/sdk'
import { toast } from 'sonner'

export function CampaignHomeComposition() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const me = useCurrentUserQuery()
  const campaignId = me.data?.data?.campaignId ?? null
  const existing = useCandidateQuery(campaignId ?? '')
  const uploadMedia = useUploadMediaCommand()
  const removeMedia = useRemoveMediaCommand()
  const politicalDirectionRef = useRef<PoliticalDirectionStepHandle>(null)

  const [hydrated, setHydrated] = useState(false)
  const [defaults, setDefaults] = useState<Partial<LaunchCampaignFormInput>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [portraitFile, setPortraitFile] = useState<File | null>(null)
  const [clearPortrait, setClearPortrait] = useState(false)

  const draftId = campaignId ?? existing.data?.data?.id ?? null
  const draftVersion = existing.data?.data?.version ?? 1
  const existingPortraitUrl = existing.data?.data?.portraitMediaUrl ?? null
  const isProfileEdit = location.pathname === '/settings/profile'
  const isPublished = Boolean(existing.data?.data && existing.data.data.status !== 'DRAFT')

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
    ...(isProfileEdit
      ? {
          mode: 'edit' as const,
          title: 'Edit public profile',
          description: 'Your saved changes appear on the same profile everyone sees.',
          submitLabel: 'Save profile',
        }
      : {
          submitLabel: draftId ? 'Launch campaign' : 'Create campaign',
        }),
    defaultValues: defaults,
  }

  async function onSubmit(data: LaunchCampaignFormInput) {
    setIsSubmitting(true)
    const client = getApiClient()
    let uploadedPortraitId: string | null = null
    try {
      if (isProfileEdit) await politicalDirectionRef.current?.save()

      let id = draftId
      let version = draftVersion
      let handle = existing.data?.data?.handle ?? null
      const shouldLaunch = !existing.data?.data || existing.data.data.status === 'DRAFT'

      if (!id) {
        const { data: created, error, response } = await client.POST('/campaigns', {
          body: {
            publicName: data.publicName,
            ...(data.location ? { location: data.location } : {}),
          },
        })
        if (error) throwApiError(response.status, error)
        id = created?.data?.id ?? null
        handle = created?.data?.handle ?? null
        version = created?.data?.version ?? 1
        if (!id) throw new Error('Campaign create returned no id')
        await queryClient.invalidateQueries({ queryKey: ['me'] })
      }

      if (portraitFile) {
        const dimensions = await imageDimensions(portraitFile)
        const uploaded = await uploadMedia.mutateAsync({
          kind: 'IMAGE',
          filename: portraitFile.name,
          blob: portraitFile,
          ...dimensions,
        })
        uploadedPortraitId = uploaded.data?.id ?? null
        if (!uploadedPortraitId) throw new Error('Portrait upload did not complete')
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
            ...(uploadedPortraitId
              ? { portraitMediaId: uploadedPortraitId }
              : clearPortrait
                ? { portraitMediaId: null }
                : {}),
          },
        },
      )
      if (updateError) throwApiError(updateRes.status, updateError)
      version = updated?.data?.version ?? version + 1
      handle = updated?.data?.handle ?? handle

      if (shouldLaunch) {
        const { error: launchError, response: launchRes } = await client.POST(
          '/campaigns/{campaignId}/launch',
          { params: { path: { campaignId: id } } },
        )
        if (launchError) throwApiError(launchRes.status, launchError)
      }

      await queryClient.invalidateQueries({ queryKey: ['me'] })
      await queryClient.invalidateQueries({ queryKey: ['campaign', id] })
      await queryClient.invalidateQueries({ queryKey: ['campaign', 'handle'] })
      toast.success(shouldLaunch ? 'Campaign launched' : 'Profile updated')
      navigate(handle ? `/${handle}` : `/campaigns/${id}`)
    } catch (err) {
      if (uploadedPortraitId) await removeMedia.mutateAsync(uploadedPortraitId).catch(() => undefined)
      toast.error(err instanceof ApiError ? err.message : 'Could not create campaign')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (campaignId && !hydrated && existing.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading your draft…</p>
  }

  if (!isProfileEdit && isPublished && existing.data?.data?.handle) {
    return <Navigate to={`/${existing.data.data.handle}`} replace />
  }

  if (isProfileEdit && !campaignId && !me.isLoading) {
    return <Navigate to="/onboarding" replace />
  }

  return (
    <FormSurface<LaunchCampaignFormInput>
      key={draftId ?? 'new'}
      config={config}
      isLoading={isSubmitting}
      onSubmit={onSubmit}
      footer={
        <div className="space-y-8 pt-2">
          <PortraitUploadField
            existingUrl={existingPortraitUrl}
            name={defaults.publicName}
            disabled={isSubmitting}
            onFileChange={(file) => {
              setPortraitFile(file)
              if (file) setClearPortrait(false)
            }}
            onClearExisting={() => {
              setPortraitFile(null)
              setClearPortrait(true)
            }}
          />
          <section className="space-y-3">
            <h2 className="text-sm font-medium">Political direction</h2>
            <PoliticalDirectionStep ref={politicalDirectionRef} deferred={isProfileEdit} />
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
