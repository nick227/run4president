import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { mapPost, usePageQuery, usePostQuery, useTopicsQuery } from '@/application/queries/post.queries'
import { useCreatePostCommand, useUpdatePostCommand } from '@/application/commands/post.commands'
import { useRemoveMediaCommand, useUploadMediaCommand } from '@/application/commands/media.commands'
import { VideoCapturePanel } from '@/presentation/capabilities/video-capture/VideoCapturePanel'
import { useVideoCaptureSession } from '@/presentation/capabilities/video-capture/useVideoCaptureSession'
import { Button } from '@/presentation/ui/forms/Button'
import { Input } from '@/presentation/ui/forms/Input'
import { SegmentedControl } from '@/presentation/ui/forms/SegmentedControl'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { ApiError } from '@project/sdk'
import { toast } from 'sonner'

type Format = 'SHORT' | 'STORY' | 'PAGE'
type Attachment = 'NONE' | 'IMAGE' | 'VIDEO'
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
  const [attachment, setAttachment] = useState<Attachment>(initialFormat === 'STORY' ? 'IMAGE' : 'NONE')
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [body, setBody] = useState('')
  const [categoryTopicId, setCategoryTopicId] = useState('')
  const [tagTopicIds, setTagTopicIds] = useState<string[]>([])
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [storyVideoFile, setStoryVideoFile] = useState<File | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null)
  const [phase, setPhase] = useState<PublishPhase>('idle')
  const [hydratedEditId, setHydratedEditId] = useState<string | null>(null)

  const topics = topicsQuery.data?.data ?? []
  const categoryGroup = topics.find((topic) => topic.slug === 'blog-categories')
  const categories = topics.filter((topic) => topic.parentId === categoryGroup?.id)
  const tags = topics.filter((topic) => !topic.parentId && topic.slug !== 'blog-categories')

  useEffect(() => {
    if (attachment === 'VIDEO' && videoSession.phase === 'idle') void videoSession.connectCamera()
  }, [attachment, videoSession])

  useEffect(() => {
    if (!postToEdit || hydratedEditId === postToEdit.id) return
    setFormat(postToEdit.format)
    setTitle(postToEdit.title ?? '')
    setSlug(postToEdit.slug ?? '')
    setBody(postToEdit.body ?? '')
    setCategoryTopicId(postToEdit.category?.id ?? '')
    setTagTopicIds(postToEdit.tags.map((tag) => tag.id))
    setAttachment(postToEdit.media[0]?.kind === 'VIDEO' ? 'VIDEO' : postToEdit.media.length ? 'IMAGE' : 'NONE')
    setHydratedEditId(postToEdit.id)
  }, [hydratedEditId, postToEdit])

  useEffect(() => () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl)
  }, [imagePreviewUrl])

  const busy = phase !== 'idle' || createPost.isPending || updatePost.isPending || uploadMedia.isPending
  const hasRequiredMedia =
    format !== 'STORY' ||
    (attachment === 'IMAGE' && Boolean(imageFile || postToEdit?.thumbnailMediaId))
  const canAuthor = format === 'PAGE' ? isAdmin : Boolean(campaignId || isAdmin)
  const canPost = Boolean(
    canAuthor &&
    body.trim() &&
    (format === 'SHORT' || title.trim()) &&
    (format !== 'PAGE' || slug.trim()) &&
    (format !== 'STORY' || categoryTopicId) &&
    hasRequiredMedia &&
    !busy,
  )

  function setPostFormat(next: 'SHORT' | 'STORY') {
    setFormat(next)
    if (next === 'STORY') setAttachment('IMAGE')
  }

  function selectImage(file: File | null) {
    setImageFile(file)
    setImagePreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous)
      return file ? URL.createObjectURL(file) : null
    })
  }

  async function handlePublish() {
    if (!canPost) return
    const uploadedMediaIds: string[] = []
    let uploadedThumbnailId: string | null = null
    try {
      if (attachment === 'IMAGE' && imageFile) {
        setPhase('uploading')
        uploadedThumbnailId = (await uploadMedia.mutateAsync({
          kind: 'IMAGE',
          filename: imageFile.name,
          blob: imageFile,
          ...(await imageDimensions(imageFile)),
        })).data?.id ?? null
        if (uploadedThumbnailId) uploadedMediaIds.push(uploadedThumbnailId)
      } else if (attachment === 'VIDEO' && videoSession.recordedBlob) {
        setPhase('uploading')
        const videoId = (await uploadMedia.mutateAsync({
          kind: 'VIDEO',
          filename: `campaign-video-${Date.now()}.webm`,
          blob: videoSession.recordedBlob,
          durationSeconds: Math.max(1, Math.ceil(videoSession.elapsedSeconds)),
        })).data?.id ?? null
        if (videoId) uploadedMediaIds.push(videoId)
      }
      if (format === 'STORY' && storyVideoFile) {
        const videoId = (await uploadMedia.mutateAsync({
          kind: 'VIDEO',
          filename: storyVideoFile.name,
          blob: storyVideoFile,
        })).data?.id ?? null
        if (videoId) uploadedMediaIds.push(videoId)
      }
      if (attachment !== 'NONE' && !uploadedMediaIds.length && !postToEdit?.mediaIds.length) {
        throw new Error('Media upload did not complete')
      }

      setPhase('publishing')
      const nextMediaIds = postToEdit
        ? [
            ...postToEdit.mediaIds.filter((id) => !uploadedThumbnailId || id !== postToEdit.thumbnailMediaId),
            ...uploadedMediaIds,
          ]
        : uploadedMediaIds
      const shared = {
        title: format === 'SHORT' ? undefined : title.trim(),
        slug: format === 'PAGE' ? slug.trim() : undefined,
        body: body.trim(),
        visibility: 'PUBLIC' as const,
        categoryTopicId: format === 'STORY' ? categoryTopicId : undefined,
        tagTopicIds: format === 'PAGE' ? [] : tagTopicIds,
        ...(uploadedMediaIds.length
          ? {
              mediaIds: nextMediaIds,
              thumbnailMediaId: format === 'STORY' ? uploadedThumbnailId ?? postToEdit?.thumbnailMediaId ?? undefined : undefined,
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
            thumbnailMediaId: format === 'STORY' ? uploadedThumbnailId ?? undefined : undefined,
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
          <p className="text-sm text-muted-foreground">
            {format === 'PAGE' ? 'Published as a static page and excluded from the River.' : 'Published through the shared Post lifecycle.'}
          </p>
        </div>
        <div className="page-header-actions">
          <Button variant="outline" onClick={() => navigate(-1)} disabled={busy}>Cancel</Button>
          <Button size="lg" loading={busy} disabled={!canPost} onClick={() => void handlePublish()}>Publish</Button>
        </div>
      </header>

      {format !== 'PAGE' && !postToEdit ? (
        <SegmentedControl
          aria-label="Post format"
          value={format as 'SHORT' | 'STORY'}
          options={[{ id: 'SHORT', label: 'Short post' }, { id: 'STORY', label: 'Story' }]}
          onChange={setPostFormat}
        />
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

      {format !== 'STORY' ? (
        <SegmentedControl
          aria-label="Attached media"
          value={attachment}
          options={[
            { id: 'NONE', label: 'No media' },
            { id: 'IMAGE', label: 'Image' },
            { id: 'VIDEO', label: 'Video' },
          ]}
          onChange={setAttachment}
        />
      ) : null}

      {attachment === 'IMAGE' ? (
        <div className="space-y-3">
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={(event) => selectImage(event.target.files?.[0] ?? null)} />
          {imagePreviewUrl ? <img src={imagePreviewUrl} alt="Selected upload" className="max-h-72 w-full rounded-md object-cover" /> : null}
          {format === 'STORY' ? <p className="micro">This image is the story thumbnail and first full-size attachment.</p> : null}
        </div>
      ) : null}

      {format === 'STORY' ? (
        <label className="block space-y-2 text-sm font-medium">
          <span>Optional story video</span>
          <input
            type="file"
            accept="video/webm,video/mp4,video/quicktime"
            disabled={busy}
            onChange={(event) => setStoryVideoFile(event.target.files?.[0] ?? null)}
          />
          <span className="micro block">The image remains the River thumbnail; the video plays on the full post page.</span>
        </label>
      ) : null}

      {attachment === 'VIDEO' ? <VideoCapturePanel session={videoSession} enabled={canAuthor && !busy} /> : null}

      <Textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={format === 'SHORT' ? 8 : 16}
        maxLength={format === 'SHORT' ? 5000 : 50000}
        placeholder={format === 'SHORT' ? 'Share a campaign update…' : 'Write the full content…'}
        className="text-base leading-relaxed"
        disabled={busy}
      />

      {format !== 'PAGE' && tags.length ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Tags</legend>
          <div className="flex flex-wrap gap-3">
            {tags.map((tag) => (
              <label key={tag.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={tagTopicIds.includes(tag.id)}
                  onChange={(event) => setTagTopicIds((current) =>
                    event.target.checked ? [...current, tag.id] : current.filter((id) => id !== tag.id))}
                />
                {tag.name}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
    </div>
  )
}
