import { Share2, ThumbsUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useCreateReaction, useDeleteReaction, useReactions } from '@project/sdk'
import type { RiverItem } from '@/domain/entities/river-item/river-item.model'
import { riverItemHref } from '@/domain/entities/river-item/river-item.links'
import { cn } from '@/presentation/ui/cn'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { PollViewerActions, usePollViewerStatus } from '@/presentation/capabilities/polls/PollViewerActions'

function reactionSubjectType(item: RiverItem): string {
  return item.sourceEntityType === 'Debate'
    ? 'DEBATE_ARCHIVE'
    : item.sourceEntityType.toUpperCase()
}

function PollDetailActions({ item }: { item: RiverItem }) {
  const allowRevision = item.renderPayload.allowRevision === true
  const status = typeof item.renderPayload.pollStatus === 'string'
    ? item.renderPayload.pollStatus
    : 'ACTIVE'
  const viewer = usePollViewerStatus(item.sourceEntityId, { allowRevision, status })
  return (
    <div className="flex min-h-10 items-center px-2.5">
      <PollViewerActions viewer={viewer} linkClassName="flex min-h-10 items-center" />
    </div>
  )
}

function GenericDetailLink({ item }: { item: RiverItem }) {
  const href = riverItemHref(item)
  const label = item.sourceEntityType === 'Debate' ? 'View debate' : 'View details'
  return (
    <Link
      to={href}
      className="flex min-h-10 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground active:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {label}
    </Link>
  )
}

export function RiverEngagement({ item }: { item: RiverItem }) {
  const subjectType = reactionSubjectType(item)
  const currentUser = useCurrentUserQuery()
  const reactions = useReactions(item.sourceEntityId, subjectType)
  const createReaction = useCreateReaction(item.sourceEntityId, subjectType)
  const deleteReaction = useDeleteReaction(item.sourceEntityId, subjectType)
  const reactionCount = reactions.data?.data?.length ?? 0
  const myLike = reactions.data?.data?.find(
    (reaction) =>
      reaction.kind === 'LIKE' && reaction.authorId === currentUser.data?.data?.id,
  )
  const href = riverItemHref(item)

  async function shareItem() {
    const url = new URL(href, window.location.origin).toString()
    const title =
      typeof item.renderPayload.title === 'string'
        ? item.renderPayload.title
        : 'Run For President'

    try {
      if (navigator.share) {
        await navigator.share({ title, url })
        return
      }
      await navigator.clipboard.writeText(url)
      toast.success('Link copied')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      toast.error('Could not share this item')
    }
  }

  return (
    <footer className="-mx-1 mt-5 flex min-h-12 items-center gap-1 rounded-md bg-gradient-to-r from-primary/10 via-muted/30 to-transparent px-1.5 py-1">
        <button
          type="button"
          className={cn(
            'flex min-h-10 items-center gap-2 rounded-md px-2.5 text-xs font-medium text-muted-foreground',
            'transition-colors hover:bg-accent/60 hover:text-foreground active:bg-accent',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            myLike && 'text-primary',
          )}
          aria-pressed={Boolean(myLike)}
          disabled={createReaction.isPending || deleteReaction.isPending}
          onClick={async () => {
            try {
              if (myLike) {
                await deleteReaction.mutateAsync(myLike.id)
              } else {
                await createReaction.mutateAsync('LIKE')
              }
            } catch {
              toast.error('Could not update your reaction')
            }
          }}
        >
          <ThumbsUp size={16} fill={myLike ? 'currentColor' : 'none'} aria-hidden="true" />
          <span>Thumbs up</span>
          {!reactions.isLoading && reactionCount > 0 ? (
            <span className="font-normal tabular-nums">{reactionCount}</span>
          ) : null}
        </button>
        {item.sourceEntityType === 'Poll' ? (
          <PollDetailActions item={item} />
        ) : (
          <GenericDetailLink item={item} />
        )}
        <button
          type="button"
          className="ml-auto flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground active:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Share"
          onClick={() => void shareItem()}
        >
          <Share2 size={16} aria-hidden="true" />
        </button>
    </footer>
  )
}
