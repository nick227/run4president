import { useEffect, useRef } from 'react'

type Message = {
  id: string
  body: string
  senderId: string
  createdAt: string
  status?: string
}

type Participant = {
  campaignId: string
  status: string
  publicName?: string
  ownerId?: string
}

type DebateChatTimelineProps = {
  messages: Message[]
  participants: Participant[]
  onDeleteMessage?: (messageId: string) => void
  isModerator?: boolean
  hasNextPage?: boolean
  isFetchingNextPage?: boolean
  onLoadMore?: () => void
}

export function DebateChatTimeline({
  messages,
  participants,
  onDeleteMessage,
  isModerator,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
}: DebateChatTimelineProps) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const isFirstRender = useRef(true)

  useEffect(() => {
    if (isFirstRender.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
      isFirstRender.current = false
    }
  }, [messages.length])

  return (
    <div className="flex-1 overflow-y-auto space-y-4 p-4 border border-border rounded-lg bg-card min-h-[300px] max-h-[500px]">
      {hasNextPage && (
        <div className="text-center py-2 border-b border-border mb-2">
          <button
            onClick={onLoadMore}
            disabled={isFetchingNextPage}
            className="text-xs text-primary hover:underline disabled:opacity-50"
          >
            {isFetchingNextPage ? 'Loading older statements...' : 'Load older statements'}
          </button>
        </div>
      )}
      {messages.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground text-sm">
          No statements have been made yet in this debate.
        </div>
      ) : (
        messages.map((message) => {
          const participant = participants.find((p) => p.ownerId === message.senderId)
          const senderName = participant?.publicName ?? 'System'

          return (
            <div key={message.id} className="space-y-1 group relative">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-foreground">
                    {senderName}
                  </span>
                  {message.status === 'REMOVED' && (
                    <span className="text-[10px] text-red-500 bg-red-100 dark:bg-red-950/40 px-1.5 py-0.5 rounded">
                      Removed
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-muted-foreground">
                    {new Date(message.createdAt).toLocaleTimeString()}
                  </span>
                  {isModerator && message.status !== 'REMOVED' && onDeleteMessage && (
                    <button
                      onClick={() => onDeleteMessage(message.id)}
                      className="text-[10px] text-red-500 hover:underline opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
              <div className={`text-sm p-2 rounded-md whitespace-pre-wrap ${
                message.status === 'REMOVED'
                  ? 'text-red-500/80 bg-red-50 dark:bg-red-950/20 italic'
                  : 'text-muted-foreground bg-muted'
              }`}>
                {message.body}
              </div>
            </div>
          )
        })
      )}
      <div ref={bottomRef} />
    </div>
  )
}

