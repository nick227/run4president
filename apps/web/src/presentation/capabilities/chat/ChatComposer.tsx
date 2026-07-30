import { useEffect, useRef, useState } from 'react'
import { FileText, Paperclip, SendHorizontal, X } from 'lucide-react'
import { Button } from '@/presentation/ui/forms/Button'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { useUploadMediaCommand } from '@/application/commands/media.commands'

type PendingAttachment = {
  file: File
  previewUrl: string | null
  kind: 'IMAGE' | 'AUDIO' | 'VIDEO' | 'FILE'
  contentType: string
}

function kindFor(file: File): PendingAttachment['kind'] {
  if (file.type.startsWith('image/')) return 'IMAGE'
  if (file.type.startsWith('video/')) return 'VIDEO'
  if (file.type.startsWith('audio/')) return 'AUDIO'
  return 'FILE'
}

function contentTypeFor(file: File) {
  if (file.type) return file.type
  const extension = file.name.split('.').pop()?.toLowerCase()
  return ({
    md: 'text/markdown',
    txt: 'text/plain',
    csv: 'text/csv',
    json: 'application/json',
    pdf: 'application/pdf',
  } as Record<string, string>)[extension ?? ''] ?? 'application/octet-stream'
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function PendingAttachmentPreview({ attachment }: { attachment: PendingAttachment }) {
  if (attachment.kind === 'IMAGE' && attachment.previewUrl) {
    return <img src={attachment.previewUrl} alt="" className="h-12 w-12 rounded-md object-cover" />
  }
  if (attachment.kind === 'VIDEO' && attachment.previewUrl) {
    return <video src={attachment.previewUrl} muted className="h-12 w-16 rounded-md bg-black object-cover" />
  }
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
      <FileText className="h-5 w-5" aria-hidden="true" />
    </span>
  )
}

type Props = {
  onSend: (input: { text: string; attachmentMediaId?: string }) => Promise<unknown>
  isSending?: boolean
  placeholder?: string
  sendLabel?: string
}

/**
 * The one composer every chat surface in the app should use — debate chat
 * today, direct messages once that composition exists. Voice-to-text via
 * Textarea's own `voice` prop (same speech-recognition infra as every other
 * voice-enabled field), plus an optional image/video/audio attachment
 * uploaded through the same media pipeline as posts and portraits.
 */
export function ChatComposer({ onSend, isSending, placeholder = 'Write a message…', sendLabel = 'Send' }: Props) {
  const [text, setText] = useState('')
  const [pending, setPending] = useState<PendingAttachment | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const uploadMedia = useUploadMediaCommand()

  useEffect(() => {
    return () => {
      if (pending?.previewUrl) URL.revokeObjectURL(pending.previewUrl)
    }
  }, [pending])

  function selectFile(file: File | null) {
    setPending((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl)
      if (!file) return null
      const kind = kindFor(file)
      return {
        file,
        kind,
        contentType: contentTypeFor(file),
        previewUrl: kind === 'FILE' ? null : URL.createObjectURL(file),
      }
    })
  }

  const isBusy = Boolean(isSending) || uploadMedia.isPending
  const canSubmit = (text.trim().length > 0 || pending) && !isBusy

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!canSubmit) return
    try {
      let attachmentMediaId: string | undefined
      if (pending) {
        const uploaded = await uploadMedia.mutateAsync({
          kind: pending.kind,
          filename: pending.file.name,
          contentType: pending.contentType,
          blob: pending.file,
        })
        attachmentMediaId = uploaded.data?.id
      }
      await onSend({ text: text.trim(), attachmentMediaId })
      setText('')
      selectFile(null)
      if (inputRef.current) inputRef.current.value = ''
      textareaRef.current?.focus()
    } catch {
      // Error toast is the caller's responsibility (it owns the send mutation).
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-background/95 p-3 sm:p-4">
      {pending ? (
        <div className="mb-2 flex items-center gap-3 rounded-lg border border-border bg-surface p-2">
          <PendingAttachmentPreview attachment={pending} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">{pending.file.name}</p>
            <p className="text-[11px] text-muted-foreground">
              {pending.kind.toLowerCase()} · {formatBytes(pending.file.size)}
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0"
            disabled={isBusy}
            onClick={() => selectFile(null)}
            aria-label="Remove attachment"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-xl border border-input-border bg-background focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-ring/20">
        <Textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              if (canSubmit) event.currentTarget.form?.requestSubmit()
            }
          }}
          placeholder={placeholder}
          rows={2}
          disabled={isBusy}
          voice
          voiceMode="append"
          className="min-h-[4.5rem] border-0 px-3.5 py-3 text-[15px] leading-relaxed shadow-none focus-visible:ring-0"
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,video/webm,video/mp4,video/quicktime,audio/webm,audio/mpeg,audio/mp4,audio/wav,audio/ogg,application/pdf,text/plain,text/csv,text/markdown,application/json,.pdf,.txt,.csv,.md,.json"
          className="sr-only"
          disabled={isBusy}
          onChange={(e) => selectFile(e.target.files?.[0] ?? null)}
        />
        <div className="flex items-center gap-2 px-2 pb-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-9 min-h-9 w-9 text-muted-foreground"
            disabled={isBusy}
            onClick={() => inputRef.current?.click()}
            aria-label="Attach media"
          >
            <Paperclip className="h-4 w-4" aria-hidden="true" />
          </Button>
          <span className="hidden text-[11px] text-muted-foreground sm:inline">Enter to send · Shift + Enter for a new line</span>
          <Button type="submit" size="sm" disabled={!canSubmit} loading={isBusy} className="ml-auto rounded-lg px-3.5 shadow-none">
            {sendLabel}
            {!isBusy ? <SendHorizontal className="h-4 w-4" aria-hidden="true" /> : null}
          </Button>
        </div>
      </div>
    </form>
  )
}
