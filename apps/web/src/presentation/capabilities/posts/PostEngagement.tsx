import { useState } from 'react'
import { useComments, useCreateComment, useCreateReaction, useReactions, useReportPost } from '@project/sdk'
import { Button } from '@/presentation/ui/forms/Button'
import { Textarea } from '@/presentation/ui/forms/Textarea'
import { toast } from 'sonner'

export function PostEngagement({ postId }: { postId: string }) {
  const comments = useComments('POST', postId)
  const reactions = useReactions(postId)
  const createComment = useCreateComment(postId)
  const createReaction = useCreateReaction(postId)
  const report = useReportPost(postId)
  const [body, setBody] = useState('')

  const counts = (reactions.data?.data ?? []).reduce<Record<string, number>>((result, reaction) => {
    result[reaction.kind] = (result[reaction.kind] ?? 0) + 1
    return result
  }, {})

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {['LIKE', 'INSIGHTFUL', 'FUNNY'].map((kind) => (
          <Button
            key={kind}
            type="button"
            variant="outline"
            loading={createReaction.isPending}
            onClick={() => void createReaction.mutateAsync(kind)}
          >
            {kind.toLowerCase()} {counts[kind] ? `· ${counts[kind]}` : ''}
          </Button>
        ))}
        <Button
          type="button"
          variant="ghost"
          loading={report.isPending}
          onClick={async () => {
            const details = window.prompt('Briefly describe the problem with this post:')
            if (details === null) return
            await report.mutateAsync(details || undefined)
            toast.success('Report submitted')
          }}
        >
          Report
        </Button>
      </div>

      <form
        className="space-y-2"
        onSubmit={async (event) => {
          event.preventDefault()
          if (!body.trim()) return
          await createComment.mutateAsync(body.trim())
          setBody('')
        }}
      >
        <Textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="Join the discussion…"
        />
        <Button type="submit" loading={createComment.isPending} disabled={!body.trim()}>Comment</Button>
      </form>

      <div className="space-y-4">
        {(comments.data?.data ?? []).map((comment) => (
          <article key={comment.id} className="border-t pt-3">
            <p className="whitespace-pre-wrap text-sm">{comment.body}</p>
            <p className="micro mt-1">{new Date(comment.createdAt).toLocaleString()}</p>
          </article>
        ))}
        {!comments.isLoading && !comments.data?.data?.length ? (
          <p className="text-sm text-muted-foreground">No comments yet.</p>
        ) : null}
      </div>
    </div>
  )
}
