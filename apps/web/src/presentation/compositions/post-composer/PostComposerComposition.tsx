import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { mapPost, usePageQuery, usePostQuery, useTopicsQuery } from '@/application/queries/post.queries'
import { useCreatePostCommand, useUpdatePostCommand } from '@/application/commands/post.commands'
import { useRemoveMediaCommand, useUploadMediaCommand } from '@/application/commands/media.commands'
import { useVideoCaptureSession } from '@/presentation/capabilities/video-capture/useVideoCaptureSession'
import {
  PostMediaPicker,
  type PostMediaSelection,
} from '@/presentation/compositions/post-composer/PostMediaPicker'
import { Button } from '@/presentation/ui/forms/Button'
import { Input } from '@/presentation/ui/forms/Input'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { ApiError } from '@project/sdk'
import { toast } from 'sonner'

type Format = 'SHORT' | 'STORY' | 'PAGE'
type PublishPhase = 'idle' | 'uploading' | 'processing' | 'publishing'

async function imageDimensions(file: File) {
  if (!('createImageBitmap' in window)) return {}
  const bitmap = await createImageBitmap(file)
  const dimensions = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return dimensions
}

export function PostComposerComposition() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const me = useCurrentUserQuery()
  const topicsQuery = useTopicsQuery()
  const campaignId = me.data?.data?.campaignId ?? null
  const isAdmin = me.data?.data?.role === 'ADMIN'
  const requestedFormat = params.get('format')?.toUpperCase()
  const editPostId = params.get('edit') ?? ''
  const editPageSlug = params.get('page') ?? ''
  const postToEditQuery = usePostQuery(editPostId)
  const pageToEditQuery = usePageQuery(editPageSlug)
  const postToEdit = postToEditQuery.data?.data
    ? mapPost(postToEditQuery.data.data)
    : pageToEditQuery.data?.data
      ? mapPost(pageToEditQuery.data.data)
      : null
  const initialFormat: Format =
    requestedFormat === 'STORY' ? 'STORY' : requestedFormat === 'PAGE' ? 'PAGE' : 'SHORT'

  const createPost = useCreatePostCommand()
  const updatePost = useUpdatePostCommand(postToEdit?.id ?? '')
  const uploadMedia = useUploadMediaCommand()
  const removeMedia = useRemoveMediaCommand()
  const videoSession = useVideoCaptureSession()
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
    if (mediaSelection?.source === 'recording' && videoSession.phase === 'idle') {
      void videoSession.connectCamera()
    }
  }, [mediaSelection, videoSession])

  useEffect(() => {
    if (!postToEdit || hydratedEditId === postToEdit.id) return
    setFormat(postToEdit.format)
    setTitle(postToEdit.title ?? '')
    setSlug(postToEdit.slug ?? '')
    setBody(postToEdit.body ?? '')
    setCategoryTopicId(postToEdit.category?.id ?? '')
    setHydratedEditId(postToEdit.id)
  }, [hydratedEditId, postToEdit])

  const busy = phase !== 'idle' || createPost.isPending || updatePost.isPending || uploadMedia.isPending
  const hasMedia = Boolean(mediaSelection || postToEdit?.mediaIds.length)
  const mediaReady =
    mediaSelection?.source !== 'recording' || Boolean(videoSession.recordedBlob)
  const canAuthor = format === 'PAGE' ? isAdmin : Boolean(campaignId || isAdmin)
  const canPost = Boolean(
    canAuthor &&
    body.trim() &&
    mediaReady &&
    (format === 'SHORT' || title.trim()) &&
    (format !== 'PAGE' || slug.trim()) &&
    (format !== 'STORY' || categoryTopicId) &&
    (format !== 'STORY' || hasMedia) &&
    !busy,
  )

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
        })).data?.id
        if (mediaId) uploadedMediaIds.push(mediaId)
      } else if (mediaSelection?.source === 'recording' && videoSession.recordedBlob) {
        setPhase('uploading')
        const videoId = (await uploadMedia.mutateAsync({
          kind: 'VIDEO',
          filename: `campaign-video-${Date.now()}.webm`,
          blob: videoSession.recordedBlob,
          durationSeconds: Math.max(1, Math.ceil(videoSession.elapsedSeconds)),
        })).data?.id ?? null
        if (videoId) uploadedMediaIds.push(videoId)
      }
      if (mediaSelection && !uploadedMediaIds.length) {
        throw new Error('Media upload did not complete')
      }

      setPhase('publishing')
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
      toast.success(postToEdit ? 'Changes published' : format === 'STORY' ? 'Story published' : format === 'PAGE' ? 'Page published' : 'Posted to the River')
      navigate(format === 'PAGE' ? `/pages/${slug.trim()}` : publishedId ? `/posts/${publishedId}` : '/')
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
    <div className="space-y-6">
      <header className="page-header">
        <div className="space-y-1">
          <h1 className="h1">{postToEdit ? 'Edit content' : format === 'STORY' ? 'New story' : format === 'PAGE' ? 'New page' : 'New post'}</h1>
          {format === 'PAGE' ? (
            <p className="text-sm text-muted-foreground">Published as a static page and excluded from the River.</p>
          ) : null}
        </div>
        <div className="page-header-actions">
          <Button variant="outline" onClick={() => navigate(-1)} disabled={busy}>Cancel</Button>
          <Button size="lg" loading={busy} disabled={!canPost} onClick={() => void handlePublish()}>Publish</Button>
        </div>
      </header>

      {format !== 'PAGE' && !postToEdit ? (
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={format === 'STORY'}
            onChange={(event) => setFormat(event.target.checked ? 'STORY' : 'SHORT')}
          />
          Make this a story
        </label>
      ) : null}

      {format !== 'SHORT' ? (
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
        session={videoSession}
        disabled={!canAuthor || busy}
        onChange={setMediaSelection}
      />

      <Textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={format === 'SHORT' ? 8 : 16}
        maxLength={format === 'SHORT' ? 5000 : 50000}
        placeholder={format === 'SHORT' ? 'Share a campaign update…' : 'Write the full content…'}
        className="text-base leading-relaxed"
        disabled={busy}
      />

    </div>
  )
}
