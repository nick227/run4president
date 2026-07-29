import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Upload, Video } from 'lucide-react'
import { VideoCapturePanel } from '@/presentation/capabilities/video-capture/VideoCapturePanel'
import type { useVideoCaptureSession } from '@/presentation/capabilities/video-capture/useVideoCaptureSession'
import { Button } from '@/presentation/ui/forms/Button'

export type PostMediaSelection =
  | { source: 'image'; file: File }
  | { source: 'video'; file: File }
  | { source: 'recording' }
  | null

type PostMediaPickerProps = {
  selection: PostMediaSelection
  session: ReturnType<typeof useVideoCaptureSession>
  disabled: boolean
  onChange: (selection: PostMediaSelection) => void
}

export function PostMediaPicker({
  selection,
  session,
  disabled,
  onChange,
}: PostMediaPickerProps) {
  const imageInput = useRef<HTMLInputElement>(null)
  const videoInput = useRef<HTMLInputElement>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null)

  useEffect(() => {
    if (selection?.source !== 'image') {
      setImagePreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(selection.file)
    setImagePreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [selection])

  function selectFile(source: 'image' | 'video', file?: File) {
    if (!file) return
    if (selection?.source === 'recording') void session.disconnectCamera()
    onChange({ source, file })
  }

  function removeMedia() {
    if (selection?.source === 'recording') void session.disconnectCamera()
    onChange(null)
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={disabled} onClick={() => videoInput.current?.click()}>
          <Upload className="h-4 w-4" aria-hidden="true" />
          Add video
        </Button>
        <Button type="button" variant="outline" disabled={disabled} onClick={() => onChange({ source: 'recording' })}>
          <Video className="h-4 w-4" aria-hidden="true" />
          Record video
        </Button>
        <Button type="button" variant="outline" disabled={disabled} onClick={() => imageInput.current?.click()}>
          <ImagePlus className="h-4 w-4" aria-hidden="true" />
          Add image
        </Button>
      </div>

      <input
        ref={videoInput}
        className="sr-only"
        type="file"
        accept="video/webm,video/mp4,video/quicktime"
        disabled={disabled}
        onChange={(event) => selectFile('video', event.target.files?.[0])}
      />
      <input
        ref={imageInput}
        className="sr-only"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        disabled={disabled}
        onChange={(event) => selectFile('image', event.target.files?.[0])}
      />

      {imagePreviewUrl ? (
        <img src={imagePreviewUrl} alt="Selected upload" className="max-h-72 w-full rounded-md object-cover" />
      ) : null}
      {selection?.source === 'video' ? (
        <p className="text-sm text-muted-foreground">{selection.file.name}</p>
      ) : null}
      {selection?.source === 'recording' ? (
        <VideoCapturePanel session={session} enabled={!disabled} />
      ) : null}
      {selection ? (
        <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={removeMedia}>
          Remove media
        </Button>
      ) : null}
    </div>
  )
}
