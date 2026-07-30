import { useEffect, useRef, useState } from 'react'
import { Avatar } from '@/presentation/ui/layout/Avatar'
import { Button } from '@/presentation/ui/forms/Button'
import { resolveMediaUrl } from '@/infrastructure/media/urls'

type Props = {
  /** Existing portrait URL when resuming a draft. */
  existingUrl?: string | null
  /** Preview name for initials fallback. */
  name?: string
  disabled?: boolean
  onFileChange: (file: File | null) => void
  /** Fired when the user clears an existing portrait (no replacement file). */
  onClearExisting?: () => void
}

export async function imageDimensions(file: File) {
  if (!('createImageBitmap' in window)) return {}
  const bitmap = await createImageBitmap(file)
  const dimensions = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return dimensions
}

/**
 * Campaign portrait picker for onboarding.
 * File is held locally until the parent uploads via media APIs + portraitMediaId.
 */
export function PortraitUploadField({
  existingUrl,
  name,
  disabled,
  onFileChange,
  onClearExisting,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [clearedExisting, setClearedExisting] = useState(false)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  function select(next: File | null) {
    setFile(next)
    setClearedExisting(false)
    setPreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous)
      return next ? URL.createObjectURL(next) : null
    })
    onFileChange(next)
    if (!next && inputRef.current) inputRef.current.value = ''
  }

  function clear() {
    select(null)
    if (existingUrl) {
      setClearedExisting(true)
      onClearExisting?.()
    }
  }

  const displayUrl = previewUrl ?? (clearedExisting ? null : existingUrl) ?? null
  const showClear = Boolean(file || (existingUrl && !clearedExisting))

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium">Photo</h2>
      <p className="text-xs text-muted-foreground">
        Optional profile photo — shown on your profile and on Home.
      </p>
      <div className="flex items-center gap-4">
        <Avatar
          src={displayUrl ? resolveMediaUrl(displayUrl) : null}
          name={name}
          size="lg"
          className="h-16 w-16 text-lg"
        />
        <div className="flex flex-col gap-2 min-w-0">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={disabled}
            className="sr-only"
            onChange={(e) => select(e.target.files?.[0] ?? null)}
          />
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            {displayUrl ? 'Change photo' : 'Upload photo'}
          </Button>
          {showClear ? (
            <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={clear}>
              Remove
            </Button>
          ) : null}
          <p className="text-xs text-muted-foreground">JPEG, PNG, WebP, or GIF · up to 10 MB</p>
        </div>
      </div>
    </section>
  )
}
