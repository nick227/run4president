import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, Download, ExternalLink, FileText, Radio } from 'lucide-react'
import { Avatar } from '@/presentation/ui/layout/Avatar'
import { Button } from '@/presentation/ui/forms/Button'
import { cn } from '@/presentation/ui/cn'
import { resolveMediaUrl } from '@/infrastructure/media/urls'

export type ChatMessage = {
  id: string
  body: string
  senderId: string
  createdAt: string
  status?: string
  attachmentMediaUrl?: string | null
  attachmentMediaKind?: 'IMAGE' | 'AUDIO' | 'VIDEO' | 'FILE' | null
  attachmentMediaFilename?: string | null
  attachmentMediaContentType?: string | null
  attachmentMediaSizeBytes?: number | null
}

type Props = {
  messages: ChatMessage[]
  /** Display name for a sender — debate resolves via participants, a DM
   * thread would resolve via its own participant list. Kept generic here. */
  resolveSenderName: (senderId: string) => string
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
  onLoadMore?: () => void
  emptyLabel?: string
  variant?: 'default' | 'live'
}

function formatBytes(bytes?: number | null) {
  if (!bytes) return null
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function AttachmentActions({ url, filename }: { url: string; filename?: string | null }) {
  const downloadUrl = `${url}${url.includes('?') ? '&' : '?'}download=1`
  return (
    <div className="flex shrink-0 items-center gap-1">
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        className="touch-target h-9 min-h-9 min-w-9 rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label={`Open ${filename ?? 'attachment'} in a new tab`}
      >
        <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </a>
      <a
        href={downloadUrl}
        className="touch-target h-9 min-h-9 min-w-9 rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label={`Download ${filename ?? 'attachment'}`}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
      </a>
    </div>
  )
}

function AttachmentPreview({
  url: rawUrl,
  kind,
  filename,
  contentType,
  sizeBytes,
}: {
  url: string
  kind: ChatMessage['attachmentMediaKind']
  filename?: string | null
  contentType?: string | null
  sizeBytes?: number | null
}) {
  const url = resolveMediaUrl(rawUrl)
  const detail = [contentType, formatBytes(sizeBytes)].filter(Boolean).join(' · ')

  if (kind === 'IMAGE') {
    return (
      <figure className="mt-2 max-w-2xl overflow-hidden rounded-lg border border-border bg-surface">
        <a href={url} target="_blank" rel="noreferrer">
          <img src={url} alt={filename ?? 'Image attachment'} loading="lazy" className="max-h-[32rem] w-full object-contain" />
        </a>
        <figcaption className="flex min-h-11 items-center gap-3 border-t border-border px-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">{filename ?? 'Image'}</p>
            {detail ? <p className="truncate text-[11px] text-muted-foreground">{detail}</p> : null}
          </div>
          <AttachmentActions url={url} filename={filename} />
        </figcaption>
      </figure>
    )
  }
  if (kind === 'VIDEO') {
    return (
      <div className="mt-2 max-w-2xl overflow-hidden rounded-lg border border-border bg-surface">
        <video src={url} controls playsInline preload="metadata" className="max-h-[32rem] w-full bg-black" />
        <div className="flex min-h-11 items-center gap-3 border-t border-border px-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">{filename ?? 'Video'}</p>
            {detail ? <p className="truncate text-[11px] text-muted-foreground">{detail}</p> : null}
          </div>
          <AttachmentActions url={url} filename={filename} />
        </div>
      </div>
    )
  }
  if (kind === 'AUDIO') {
    return (
      <div className="mt-2 max-w-xl rounded-lg border border-border bg-surface p-3">
        <div className="mb-2 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">{filename ?? 'Audio'}</p>
            {detail ? <p className="truncate text-[11px] text-muted-foreground">{detail}</p> : null}
          </div>
          <AttachmentActions url={url} filename={filename} />
        </div>
        <audio src={url} controls preload="metadata" className="w-full" />
      </div>
    )
  }

  const canPreviewDocument = [
    'application/pdf',
    'text/plain',
    'text/csv',
    'text/markdown',
    'application/json',
  ].includes(contentType ?? '')

  return (
    <div className="mt-2 max-w-2xl overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex min-h-14 items-center gap-3 px-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          <FileText className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">{filename ?? 'Document'}</p>
          {detail ? <p className="truncate text-[11px] text-muted-foreground">{detail}</p> : null}
        </div>
        <AttachmentActions url={url} filename={filename} />
      </div>
      {canPreviewDocument ? (
        <object
          data={url}
          type={contentType ?? undefined}
          aria-label={`Preview of ${filename ?? 'document'}`}
          className="h-72 w-full border-t border-border bg-background"
        >
          <p className="p-4 text-sm text-muted-foreground">
            Preview unavailable.{' '}
            <a href={url} target="_blank" rel="noreferrer" className="text-primary hover:underline">
              Open the document
            </a>
            .
          </p>
        </object>
      ) : null}
    </div>
  )
}

/**
 * The one message-list rendering every chat surface should use. Generic
 * over how a sender's name is resolved so it works for a debate roster
 * today and a DM participant list later — no debate-specific typing here.
 */
export function ChatTimeline({
  messages,
  resolveSenderName,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  emptyLabel = 'No messages yet.',
  variant = 'default',
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const previous = useRef<{ firstId?: string; lastId?: string; scrollHeight: number } | null>(null)
  const isPinnedToBottom = useRef(true)
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false)
  const visibleMessages = messages.filter((message) => message.status !== 'REMOVED')
  const firstMessageId = visibleMessages[0]?.id
  const lastMessageId = visibleMessages[visibleMessages.length - 1]?.id

  useLayoutEffect(() => {
    const viewport = scrollRef.current
    if (!viewport) return

    const prior = previous.current

    if (!prior) {
      viewport.scrollTop = viewport.scrollHeight
    } else {
      const olderMessagesLoaded = firstMessageId !== prior.firstId && lastMessageId === prior.lastId
      const newestMessageChanged = lastMessageId !== prior.lastId

      if (olderMessagesLoaded) {
        // Keep the statement the viewer was reading in the same place when
        // older pages are prepended above it.
        viewport.scrollTop += viewport.scrollHeight - prior.scrollHeight
      } else if (newestMessageChanged && isPinnedToBottom.current) {
        viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' })
        setHasUnreadMessages(false)
      } else if (newestMessageChanged) {
        setHasUnreadMessages(true)
      }
    }

    previous.current = {
      firstId: firstMessageId,
      lastId: lastMessageId,
      scrollHeight: viewport.scrollHeight,
    }
  }, [firstMessageId, lastMessageId, messages.length])

  function handleScroll() {
    const viewport = scrollRef.current
    if (!viewport) return
    const pinned = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 72
    isPinnedToBottom.current = pinned
    if (pinned) setHasUnreadMessages(false)
  }

  function jumpToLatest() {
    const viewport = scrollRef.current
    if (!viewport) return
    isPinnedToBottom.current = true
    setHasUnreadMessages(false)
    viewport.scrollTo({ top: viewport.scrollHeight, behavior: 'smooth' })
  }

  const isLive = variant === 'live'

  return (
    <div className={cn('relative min-h-0 flex-1', !isLive && 'min-h-[20rem] max-h-[34rem]')}>
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        aria-label={isLive ? 'Live debate transcript' : 'Chat history'}
        className={cn(
          'h-full overflow-y-auto overscroll-contain scroll-smooth',
          !isLive && 'rounded-lg border border-border bg-surface',
        )}
      >
        <div className={cn('flex min-h-full flex-col', isLive ? 'px-4 py-3 sm:px-6 sm:py-5' : 'p-4')}>
          <div className="mt-auto" />

          {hasNextPage ? (
            <div className="mb-4 text-center">
              <Button
                variant="outline"
                size="sm"
                className="rounded-full bg-background/90 px-4 shadow-none"
                onClick={onLoadMore}
                disabled={isFetchingNextPage}
              >
                {isFetchingNextPage ? 'Loading earlier statements…' : 'View earlier statements'}
              </Button>
            </div>
          ) : null}

          {visibleMessages.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
              {isLive ? (
                <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Radio className="h-5 w-5" aria-hidden="true" />
                </span>
              ) : null}
              <p className="max-w-xs text-sm font-medium text-foreground">{emptyLabel}</p>
              {isLive ? <p className="mt-1 text-xs text-muted-foreground">New statements will appear here live.</p> : null}
            </div>
          ) : (
            <div className={cn(isLive ? 'space-y-1' : 'space-y-4')}>
              {visibleMessages.map((message, index) => {
                const senderName = resolveSenderName(message.senderId)
                const previousMessage = visibleMessages[index - 1]
                const startsGroup =
                  !previousMessage ||
                  previousMessage.senderId !== message.senderId ||
                  new Date(message.createdAt).getTime() - new Date(previousMessage.createdAt).getTime() > 5 * 60_000
                const timestamp = new Date(message.createdAt)

                return (
                  <article
                    key={message.id}
                    className={cn(
                      'group flex items-start gap-3',
                      isLive && startsGroup && index > 0 && 'pt-4',
                      isLive && !startsGroup && 'pt-1',
                    )}
                  >
                    <div className="w-8 shrink-0">
                      {startsGroup ? <Avatar name={senderName} size="sm" className="mt-0.5 ring-2 ring-background" /> : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      {startsGroup ? (
                        <div className="mb-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <span className="text-sm font-semibold text-foreground">{senderName}</span>
                          <time
                            dateTime={message.createdAt}
                            title={timestamp.toLocaleString()}
                            className="text-[11px] tabular-nums text-muted-foreground"
                          >
                            {timestamp.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                          </time>
                        </div>
                      ) : null}
                      {message.body ? (
                        <p
                          className={cn(
                            'min-w-0 flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed',
                            isLive ? 'text-foreground/90' : 'rounded-md bg-muted p-2 text-foreground',
                          )}
                        >
                          {message.body}
                        </p>
                      ) : null}
                      {message.attachmentMediaUrl ? (
                        <AttachmentPreview
                          url={message.attachmentMediaUrl}
                          kind={message.attachmentMediaKind}
                          filename={message.attachmentMediaFilename}
                          contentType={message.attachmentMediaContentType}
                          sizeBytes={message.attachmentMediaSizeBytes}
                        />
                      ) : null}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {hasUnreadMessages ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <Button
            type="button"
            size="sm"
            className="pointer-events-auto rounded-full px-4 shadow-none"
            onClick={jumpToLatest}
          >
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
            New statements
          </Button>
        </div>
      ) : null}
    </div>
  )
}
