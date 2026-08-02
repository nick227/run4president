import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useCandidateQuery } from '@/application/queries/candidate.queries'
import { mapPost, usePageQuery, usePostQuery, useTopicsQuery } from '@/application/queries/post.queries'
import { useUpdateCandidateCommand } from '@/application/commands/candidate.commands'
import { useCreatePostCommand, useUpdatePostCommand } from '@/application/commands/post.commands'
import { useRemoveMediaCommand, useUploadMediaCommand } from '@/application/commands/media.commands'
import {
  PostMediaPicker,
  type PostMediaSelection,
} from '@/presentation/compositions/post-composer/PostMediaPicker'
import { Button } from '@/presentation/ui/forms/Button'
import { Input } from '@/presentation/ui/forms/Input'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { ApiError } from '@project/sdk'
import { toast } from 'sonner'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'

type Format = 'SHORT' | 'STORY' | 'PAGE'
type PublishPhase = 'idle' | 'uploading' | 'processing' | 'publishing'

type Props = {
  mode?: 'route' | 'inline'
  inlineContext?: 'profile' | 'river'
  onCancel?: () => void
  onPublished?: (postId?: string) => void | Promise<void>
}

async function imageDimensions(file: File) {
  if (!('createImageBitmap' in window)) return {}
  const bitmap = await createImageBitmap(file)
  const dimensions = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return dimensions
}

export function PostComposerComposition({
  mode = 'route',
  inlineContext = 'profile',
  onCancel,
  onPublished,
}: Props = {}) {
  const isInline = mode === 'inline'
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [params] = useSearchParams()
  const me = useCurrentUserQuery()
  const topicsQuery = useTopicsQuery()
  const campaignId = me.data?.data?.campaignId ?? null
  const isAdmin = me.data?.data?.role === 'ADMIN'
  const requestedFormat = isInline ? undefined : params.get('format')?.toUpperCase()
  const requestedCaptureMode =
    !isInline && params.get('mode') === 'video'
      ? 'video'
      : !isInline && params.get('mode') === 'photo'
        ? 'photo'
        : undefined
  const isProfileIntroVideo =
    !isInline && requestedCaptureMode === 'video' && params.get('to') === 'profile'
  const requestedReturnTo = (location.state as { captureReturnTo?: unknown } | null)
    ?.captureReturnTo
  const captureReturnTo =
    typeof requestedReturnTo === 'string' &&
    requestedReturnTo.startsWith('/') &&
    !requestedReturnTo.startsWith('//')
      ? requestedReturnTo
      : null
  const editPostId = isInline ? '' : params.get('edit') ?? ''
  const editPageSlug = isInline ? '' : params.get('page') ?? ''
  const postToEditQuery = usePostQuery(editPostId)
  const pageToEditQuery = usePageQuery(editPageSlug)
  const postToEdit = postToEditQuery.data?.data
    ? mapPost(postToEditQuery.data.data)
    : pageToEditQuery.data?.data
      ? mapPost(pageToEditQuery.data.data)
      : null
  const candidateQuery = useCandidateQuery(isProfileIntroVideo ? campaignId ?? '' : '')
  const initialFormat: Format =
    requestedFormat === 'STORY' ? 'STORY' : requestedFormat === 'PAGE' ? 'PAGE' : 'SHORT'

  const createPost = useCreatePostCommand()
  const updatePost = useUpdatePostCommand(postToEdit?.id ?? '')
  const updateCandidate = useUpdateCandidateCommand(isProfileIntroVideo ? campaignId ?? '' : '')
  const uploadMedia = useUploadMediaCommand()
  const removeMedia = useRemoveMediaCommand()
  const [format, setFormat] = useState<Format>(initialFormat)
  const [mediaSelection, setMediaSelection] = useState<PostMediaSelection>(null)
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [body, setBody] = useState('')
  const [categoryTopicId, setCategoryTopicId] = useState('')
  const [phase, setPhase] = useState<PublishPhase>('idle')
  const [hydratedEditId, setHydratedEditId] = useState<string | null>(null)

  const topics = topicsQuery.data?.data ?? []
  const categoryGroup = topics.find((topic) => topic.slug === 'blog-categories')
  const categories = topics.filter((topic) => topic.parentId === categoryGroup?.id)

  useEffect(() => {
    if (!postToEdit || hydratedEditId === postToEdit.id) return
    setFormat(postToEdit.format)
    setTitle(postToEdit.title ?? '')
    setSlug(postToEdit.slug ?? '')
    setBody(postToEdit.body ?? '')
    setCategoryTopicId(postToEdit.category?.id ?? '')
    setHydratedEditId(postToEdit.id)
  }, [hydratedEditId, postToEdit])

  const busy =
    phase !== 'idle' ||
    createPost.isPending ||
    updatePost.isPending ||
    updateCandidate.isPending ||
    uploadMedia.isPending
  const hasMedia = Boolean(mediaSelection || postToEdit?.mediaIds.length)
  const canAuthor = format === 'PAGE' ? isAdmin : Boolean(campaignId || isAdmin)
  const canPost = isProfileIntroVideo
    ? Boolean(
        campaignId &&
        candidateQuery.data?.data &&
        mediaSelection?.source === 'video' &&
        !busy,
      )
    : Boolean(
        canAuthor &&
        body.trim() &&
        (format === 'SHORT' || title.trim()) &&
        (format !== 'PAGE' || slug.trim()) &&
        (format !== 'STORY' || categoryTopicId) &&
        (format !== 'STORY' || hasMedia) &&
        !busy,
      )

  function resetComposer() {
    setFormat('SHORT')
    setMediaSelection(null)
    setTitle('')
    setSlug('')
    setBody('')
    setCategoryTopicId('')
    setPhase('idle')
    setHydratedEditId(null)
  }

  async function saveCapturedIntroVideo(
    selection: Exclude<PostMediaSelection, null>,
  ) {
    if (!isProfileIntroVideo || selection.source !== 'video') {
      setMediaSelection(selection)
      return
    }

    const candidate =
      candidateQuery.data?.data ??
      (campaignId ? (await candidateQuery.refetch()).data?.data : null)
    if (!candidate) {
      toast.error('Campaign profile is not ready')
      throw new Error('Campaign profile is not ready')
    }

    let uploadedMediaId: string | null = null
    try {
      setPhase('uploading')
      const uploaded = await uploadMedia.mutateAsync({
        kind: 'VIDEO',
        filename: selection.file.name,
        blob: selection.file,
        ...(selection.durationSeconds
          ? { durationSeconds: selection.durationSeconds }
          : {}),
      })
      uploadedMediaId = uploaded.data?.id ?? null
      if (!uploadedMediaId) throw new Error('Video upload did not complete')

      setPhase('publishing')
      const updated = await updateCandidate.mutateAsync({
        version: candidate.version,
        introVideoMediaId: uploadedMediaId,
      })
      if (updated.data) {
        queryClient.setQueryData(['campaign', candidate.id], updated)
        queryClient.setQueryData(
          ['campaign', 'handle', candidate.handle.toLowerCase()],
          updated,
        )
      }
      toast.success('Intro video updated')
      navigate(captureReturnTo ?? candidateProfilePath(candidate.handle), { replace: true })
    } catch (error) {
      if (uploadedMediaId) {
        await removeMedia.mutateAsync(uploadedMediaId).catch(() => undefined)
      }
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Could not update intro video',
      )
      setPhase('idle')
      throw error
    }
  }

  async function handleCancel() {
    if (isInline) {
      resetComposer()
      onCancel?.()
    } else {
      navigate(-1)
    }
  }

  async function handlePublish() {
    if (!canPost) return
    const uploadedMediaIds: string[] = []
    try {
      if (mediaSelection?.source === 'image' || mediaSelection?.source === 'video') {
        setPhase('uploading')
        const mediaId = (await uploadMedia.mutateAsync({
          kind: mediaSelection.source === 'image' ? 'IMAGE' : 'VIDEO',
          filename: mediaSelection.file.name,
          blob: mediaSelection.file,
          ...(mediaSelection.source === 'image' ? await imageDimensions(mediaSelection.file) : {}),
          ...(mediaSelection.source === 'video' && mediaSelection.durationSeconds
            ? { durationSeconds: mediaSelection.durationSeconds }
            : {}),
        })).data?.id
        if (mediaId) uploadedMediaIds.push(mediaId)
      }
      if (mediaSelection && !uploadedMediaIds.length) {
        throw new Error('Media upload did not complete')
      }

      setPhase('publishing')
      if (isProfileIntroVideo) {
        const introVideoMediaId = uploadedMediaIds[0]
        const candidate = candidateQuery.data?.data
        if (!introVideoMediaId || !candidate) throw new Error('Intro video is not ready')
        await updateCandidate.mutateAsync({
          version: candidate.version,
          introVideoMediaId,
        })
        toast.success('Intro video updated')
        navigate(captureReturnTo ?? candidateProfilePath(candidate.handle), { replace: true })
        return
      }

      const nextMediaIds = uploadedMediaIds.length ? uploadedMediaIds : postToEdit?.mediaIds ?? []
      const thumbnailMediaId =
        format === 'STORY'
          ? uploadedMediaIds[0] ?? postToEdit?.thumbnailMediaId ?? nextMediaIds[0]
          : undefined
      const shared = {
        title: format === 'SHORT' ? undefined : title.trim(),
        slug: format === 'PAGE' ? slug.trim() : undefined,
        body: body.trim(),
        visibility: 'PUBLIC' as const,
        categoryTopicId: format === 'STORY' ? categoryTopicId : undefined,
        tagTopicIds: postToEdit?.tags.map((tag) => tag.id) ?? [],
        ...(uploadedMediaIds.length
          ? {
              mediaIds: nextMediaIds,
              thumbnailMediaId,
            }
          : {}),
      }
      const result = postToEdit
        ? await updatePost.mutateAsync({ version: postToEdit.version, ...shared })
        : await createPost.mutateAsync({
            campaignId: campaignId ?? undefined,
            format,
            ...shared,
            mediaIds: nextMediaIds,
            thumbnailMediaId,
          })
      const publishedId = result.data?.id ?? postToEdit?.id
      toast.success(postToEdit ? 'Changes published' : format === 'STORY' ? 'Story published' : format === 'PAGE' ? 'Page published' : 'Posted to Home')
      if (isInline) {
        resetComposer()
        await onPublished?.(publishedId)
      } else {
        navigate(format === 'PAGE' ? `/pages/${slug.trim()}` : publishedId ? `/posts/${publishedId}` : '/')
      }
    } catch (error) {
      await Promise.all(uploadedMediaIds.map((id) => removeMedia.mutateAsync(id).catch(() => undefined)))
      toast.error(error instanceof ApiError ? error.message : error instanceof Error ? error.message : 'Could not publish')
      setPhase('idle')
    }
  }

  if (format === 'PAGE' && !isAdmin && !me.isLoading) {
    return <p className="text-sm text-destructive">Only administrators may create pages.</p>
  }

  return (
    <div className={isInline ? 'space-y-5 rounded-xl border border-border bg-surface p-4 sm:p-5' : 'space-y-6'}>
      <header className="page-header">
        <div className="space-y-1">
          {isInline ? (
            <h3 className="text-base font-semibold">
              {inlineContext === 'river' ? 'Post to Home' : 'Post to your profile'}
            </h3>
          ) : isProfileIntroVideo ? (
            <h1 className="h1">Record intro video</h1>
          ) : (
            <h1 className="h1">{postToEdit ? 'Edit content' : format === 'STORY' ? 'New story' : format === 'PAGE' ? 'New page' : 'New post'}</h1>
          )}
          {isProfileIntroVideo ? (
            <p className="text-sm text-muted-foreground">Introduce yourself in a concise, camera-ready video for your public profile.</p>
          ) : format === 'PAGE' ? (
            <p className="text-sm text-muted-foreground">Published as a static page and excluded from Home.</p>
          ) : isInline ? (
            <p className="text-sm text-muted-foreground">
              {inlineContext === 'river'
                ? 'Share a campaign update without leaving the feed.'
                : 'Share an update without leaving your campaign headquarters.'}
            </p>
          ) : null}
        </div>
        <div className="page-header-actions">
          <Button variant="outline" onClick={() => void handleCancel()} disabled={busy}>Cancel</Button>
          <Button size="lg" loading={busy} disabled={!canPost} onClick={() => void handlePublish()}>
            {isProfileIntroVideo ? 'Save intro video' : 'Publish'}
          </Button>
        </div>
      </header>

      {!isProfileIntroVideo && format !== 'PAGE' && !postToEdit ? (
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={format === 'STORY'}
            onChange={(event) => setFormat(event.target.checked ? 'STORY' : 'SHORT')}
          />
          Make this a story
        </label>
      ) : null}

      {!isProfileIntroVideo && format !== 'SHORT' ? (
        <div className="space-y-3">
          <label className="block space-y-1 text-sm font-medium">
            <span>Title</span>
            <Input value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
          </label>
          {format === 'PAGE' ? (
            <label className="block space-y-1 text-sm font-medium">
              <span>URL slug</span>
              <Input value={slug} maxLength={100} placeholder="community-rules" onChange={(event) => setSlug(event.target.value.toLowerCase())} />
            </label>
          ) : (
            <label className="block space-y-1 text-sm font-medium">
              <span>Category</span>
              <select
                className="h-11 w-full rounded border border-input-border bg-background px-3 text-sm"
                value={categoryTopicId}
                onChange={(event) => setCategoryTopicId(event.target.value)}
              >
                <option value="">Choose a category</option>
                {categories
                  .filter((category) => category.slug !== 'blog-announcements' || isAdmin)
                  .map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
          )}
        </div>
      ) : null}

      <PostMediaPicker
        selection={mediaSelection}
        disabled={!canAuthor || busy}
        initialCaptureMode={requestedCaptureMode}
        captureKinds={isProfileIntroVideo ? 'video' : 'all'}
        onChange={setMediaSelection}
        onCameraCapture={isProfileIntroVideo ? saveCapturedIntroVideo : undefined}
      />

      {!isProfileIntroVideo ? (
        <Textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={format === 'SHORT' ? 8 : 16}
          maxLength={format === 'SHORT' ? 5000 : 50000}
          placeholder={format === 'SHORT' ? 'Share a campaign update…' : 'Write the full content…'}
          className="text-base leading-relaxed"
          disabled={busy}
          autoFocus={isInline}
        />
      ) : null}

    </div>
  )
}
