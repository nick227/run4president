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
import {
  PoliticalDirectionStep,
  type PoliticalDirectionStepHandle,
} from '@/presentation/capabilities/political-direction-step/PoliticalDirectionStep'
import { PartyAffiliationPicker } from '@/presentation/capabilities/party-affiliation/PartyAffiliationPicker'
import {
  imageDimensions,
  PortraitUploadField,
} from '@/presentation/capabilities/portrait-upload/PortraitUploadField'
import {
  CameraCaptureModal,
  type CameraCaptureResult,
} from '@/presentation/capabilities/camera-capture/CameraCaptureModal'
import { ApiError, getApiClient, throwApiError } from '@project/sdk'
import { toast } from 'sonner'
import { resolveMediaUrl } from '@/infrastructure/media/urls'
import { Button } from '@/presentation/ui/forms/Button'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'

export function CampaignHomeComposition() {
  const navigate = useNavigate()
  const location = useLocation()
  usePageBreadcrumbs([{ label: 'Me', to: '/me' }, { label: location.pathname.startsWith('/settings') ? 'Campaign settings' : 'Create campaign' }])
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
  const [partyId, setPartyId] = useState<string | null>(null)
  const [partyHydrated, setPartyHydrated] = useState(false)
  const [introModalOpen, setIntroModalOpen] = useState(false)
  const [capturedIntroVideo, setCapturedIntroVideo] = useState<{
    mediaId: string
    previewUrl: string
  } | null>(null)

  const draftId = campaignId ?? existing.data?.data?.id ?? null
  const draftVersion = existing.data?.data?.version ?? 1
  const existingPortraitUrl = existing.data?.data?.portraitMediaUrl ?? null
  const existingIntroVideoUrl = existing.data?.data?.introVideoMediaUrl ?? null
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

  useEffect(() => {
    if (partyHydrated || !existing.data?.data) return
    setPartyId(existing.data.data.currentPartyId ?? null)
    setPartyHydrated(true)
  }, [existing.data?.data, partyHydrated])

  useEffect(() => {
    return () => {
      if (capturedIntroVideo?.previewUrl) {
        URL.revokeObjectURL(capturedIntroVideo.previewUrl)
      }
    }
  }, [capturedIntroVideo?.previewUrl])

  async function captureIntroVideo(result: CameraCaptureResult) {
    if (result.kind !== 'video') return
    const previewUrl = URL.createObjectURL(result.blob)
    let uploadedMediaId: string | null = null

    try {
      const uploaded = await uploadMedia.mutateAsync({
        kind: 'VIDEO',
        filename: result.filename,
        blob: result.blob,
        ...(result.durationSeconds
          ? { durationSeconds: result.durationSeconds }
          : {}),
      })
      uploadedMediaId = uploaded.data?.id ?? null
      if (!uploadedMediaId) throw new Error('Video upload did not complete')

      if (draftId && existing.data?.data) {
        const { data: updated, error, response } = await getApiClient().PATCH(
          '/campaigns/{campaignId}',
          {
            params: { path: { campaignId: draftId } },
            body: {
              version: existing.data.data.version,
              introVideoMediaId: uploadedMediaId,
            },
          },
        )
        if (error) throwApiError(response.status, error)
        if (updated) {
          queryClient.setQueryData(['campaign', draftId], updated)
          if (updated.data?.handle) {
            queryClient.setQueryData(
              ['campaign', 'handle', updated.data.handle.toLowerCase()],
              updated,
            )
          }
        }
      }

      const previousMediaId = capturedIntroVideo?.mediaId
      setCapturedIntroVideo({ mediaId: uploadedMediaId, previewUrl })
      if (previousMediaId && previousMediaId !== uploadedMediaId) {
        await removeMedia.mutateAsync(previousMediaId).catch(() => undefined)
      }
      toast.success(draftId ? 'Intro video updated' : 'Intro video ready')
    } catch (error) {
      URL.revokeObjectURL(previewUrl)
      if (uploadedMediaId) {
        await removeMedia.mutateAsync(uploadedMediaId).catch(() => undefined)
      }
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Could not save intro video',
      )
      throw error
    }
  }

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
      await politicalDirectionRef.current?.save()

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
            currentPartyId: partyId,
            ...(uploadedPortraitId
              ? { portraitMediaId: uploadedPortraitId }
              : clearPortrait
                ? { portraitMediaId: null }
                : {}),
            ...(capturedIntroVideo
              ? { introVideoMediaId: capturedIntroVideo.mediaId }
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
      navigate(handle ? candidateProfilePath(handle) : `/campaigns/${id}`)
    } catch (err) {
      if (uploadedPortraitId) await removeMedia.mutateAsync(uploadedPortraitId).catch(() => undefined)
      toast.error(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : isProfileEdit
              ? 'Could not save profile'
              : 'Could not create campaign',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (campaignId && !hydrated && existing.isLoading) {
    return <p className="text-sm text-muted-foreground">Loading your draft…</p>
  }

  if (!isProfileEdit && isPublished && existing.data?.data?.handle) {
    return <Navigate to={candidateProfilePath(existing.data.data.handle)} replace />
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
          <section className="space-y-3 rounded-lg border p-4">
            <h2 className="text-sm font-medium">Intro video</h2>
            {capturedIntroVideo?.previewUrl || existingIntroVideoUrl ? (
              <video
                src={
                  capturedIntroVideo?.previewUrl ??
                  resolveMediaUrl(existingIntroVideoUrl!)
                }
                aria-label="Current campaign introduction"
                controls
                playsInline
                preload="metadata"
                className="max-h-80 w-full rounded-lg bg-black"
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Optional — record a short introduction for your public profile.
              </p>
            )}
            <Button
              type="button"
              onClick={() => setIntroModalOpen(true)}
              variant="outline"
              className="primary-action"
            >
              {capturedIntroVideo || existingIntroVideoUrl
                ? 'Change intro video'
                : 'Record intro video'}
            </Button>
            <CameraCaptureModal
              open={introModalOpen}
              mode="video"
              onClose={() => setIntroModalOpen(false)}
              onCapture={captureIntroVideo}
            />
          </section>
          <section className="space-y-3">
            <h2 className="text-sm font-medium">Party</h2>
            <PartyAffiliationPicker value={partyId} onChange={setPartyId} disabled={isSubmitting} />
          </section>
          <section className="space-y-3">
            <h2 className="text-sm font-medium">Political direction</h2>
            <PoliticalDirectionStep ref={politicalDirectionRef} />
          </section>
        </div>
      }
    />
  )
}
