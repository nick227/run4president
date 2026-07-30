import { useEffect, useRef, useState } from 'react'
import { Camera, ImagePlus, Upload, Video } from 'lucide-react'
import {
  CameraCaptureModal,
  type CameraCaptureResult,
} from '@/presentation/capabilities/camera-capture/CameraCaptureModal'
import { Button } from '@/presentation/ui/forms/Button'

export type PostMediaSelection =
  | { source: 'image'; file: File; durationSeconds?: never }
  | { source: 'video'; file: File; durationSeconds?: number }
  | null

type PostMediaPickerProps = {
  selection: PostMediaSelection
  disabled: boolean
  initialCaptureMode?: 'photo' | 'video'
  captureKinds?: 'all' | 'video'
  onChange: (selection: PostMediaSelection) => void
  onCameraCapture?: (selection: Exclude<PostMediaSelection, null>) => void | Promise<void>
}

export function PostMediaPicker({
  selection,
  disabled,
  initialCaptureMode,
  captureKinds = 'all',
  onChange,
  onCameraCapture,
}: PostMediaPickerProps) {
  const imageInput = useRef<HTMLInputElement>(null)
  const videoInput = useRef<HTMLInputElement>(null)
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null)
  const [captureMode, setCaptureMode] = useState<'photo' | 'video' | null>(initialCaptureMode ?? null)

  useEffect(() => {
    if (selection?.source !== 'image' && selection?.source !== 'video') {
      setFilePreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(selection.file)
    setFilePreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [selection])

  function selectFile(source: 'image' | 'video', file?: File) {
    if (!file) return
    onChange({ source, file })
  }

  function removeMedia() {
    onChange(null)
  }

  async function useCameraCapture(result: CameraCaptureResult) {
    const file = new File([result.blob], result.filename, { type: result.blob.type })
    const selection: Exclude<PostMediaSelection, null> =
      result.kind === 'image'
        ? { source: 'image', file }
        : { source: 'video', file, durationSeconds: result.durationSeconds }
    if (onCameraCapture) {
      await onCameraCapture(selection)
    } else {
      onChange(selection)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-nowrap gap-2">
        <Button className="text-xs whitespace-nowrap" type="button" variant="outline" disabled={disabled} onClick={() => videoInput.current?.click()}>
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Add video</span>
        </Button>
        <Button className="text-xs whitespace-nowrap" type="button" variant="outline" disabled={disabled} onClick={() => setCaptureMode('video')}>
          <Video className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Record video</span>
        </Button>
        {captureKinds === 'all' ? (
          <>
            <Button className="text-xs whitespace-nowrap" type="button" variant="outline" disabled={disabled} onClick={() => imageInput.current?.click()}>
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Add image</span>
            </Button>
            <Button className="text-xs whitespace-nowrap" type="button" variant="outline" disabled={disabled} onClick={() => setCaptureMode('photo')}>
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Take photo</span>
            </Button>
          </>
        ) : null}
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

      {filePreviewUrl && selection?.source === 'image' ? (
        <div className="overflow-hidden rounded-lg border border-border bg-muted">
          <img src={filePreviewUrl} alt="Selected upload preview" className="max-h-96 w-full object-contain" />
        </div>
      ) : null}
      {filePreviewUrl && selection?.source === 'video' ? (
        <div className="overflow-hidden rounded-lg border border-border bg-black">
          <video
            src={filePreviewUrl}
            aria-label="Selected video preview"
            controls
            playsInline
            preload="metadata"
            className="max-h-96 w-full"
          />
        </div>
      ) : null}
      {selection ? (
        <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={removeMedia}>
          Remove media
        </Button>
      ) : null}

      <CameraCaptureModal
        open={captureMode !== null}
        mode={captureMode ?? 'video'}
        onClose={() => setCaptureMode(null)}
        onCapture={useCameraCapture}
      />
    </div>
  )
}
