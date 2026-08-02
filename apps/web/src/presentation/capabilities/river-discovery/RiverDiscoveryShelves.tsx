import { FileText, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { CandidateSummary } from '@/domain/entities/candidate/candidate.model'
import type { Post } from '@/domain/entities/post/post.model'
import { resolveMediaUrl } from '@/infrastructure/media/urls'
import { RiverShelf } from '@/presentation/surfaces/river-shelf/RiverShelf'
import { Avatar } from '@/presentation/ui/layout/Avatar'
import { Badge } from '@/presentation/ui/layout/Badge'
import { Skeleton } from '@/presentation/ui/feedback/Skeleton'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'

type Props = {
  candidates: CandidateSummary[]
  stories: Post[]
  isLoading?: boolean
}

function CandidateCard({ candidate }: { candidate: CandidateSummary }) {
  return (
    <li className="w-[min(78vw,16rem)] shrink-0 snap-start">
      <Link
        to={candidateProfilePath(candidate.handle)}
        className="group flex h-full min-h-40 flex-col justify-between rounded-lg border border-border bg-background p-4 transition-colors hover:border-input-border hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-start gap-3">
          <Avatar
            src={
              candidate.portraitMediaUrl
                ? resolveMediaUrl(candidate.portraitMediaUrl)
                : null
            }
            name={candidate.publicName}
            size="lg"
            className="h-14 w-14"
          />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 font-semibold leading-snug group-hover:underline">
              {candidate.publicName}
            </p>
            <p className="mt-1 truncate text-xs text-muted-foreground">
              @{candidate.handle}
            </p>
          </div>
        </div>
        <div className="mt-4 space-y-2">
          {candidate.slogan ? (
            <p className="line-clamp-2 text-sm leading-5 text-foreground/80">
              {candidate.slogan}
            </p>
          ) : null}
          {candidate.location ? (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="truncate">{candidate.location}</span>
            </p>
          ) : null}
        </div>
      </Link>
    </li>
  )
}

function StoryCard({ story }: { story: Post }) {
  const thumbnail =
    story.media.find((media) => media.id === story.thumbnailMediaId) ?? story.media[0]
  const thumbnailUrl = thumbnail?.thumbnailUrl ?? thumbnail?.url

  return (
    <li className="w-[min(78vw,17rem)] shrink-0 snap-start">
      <Link
        to={`/posts/${story.id}`}
        className="group block h-full overflow-hidden rounded-lg border border-border bg-background transition-colors hover:border-input-border hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex aspect-[16/9] items-center justify-center overflow-hidden bg-muted">
          {thumbnailUrl && thumbnail?.kind !== 'AUDIO' && thumbnail?.kind !== 'FILE' ? (
            thumbnail?.kind === 'VIDEO' && !thumbnail.thumbnailUrl ? (
              <video
                src={resolveMediaUrl(thumbnailUrl)}
                className="h-full w-full object-cover"
                muted
                playsInline
                preload="metadata"
              />
            ) : (
              <img
                src={resolveMediaUrl(thumbnailUrl)}
                alt=""
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                loading="lazy"
              />
            )
          ) : (
            <FileText className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
          )}
        </div>
        <div className="space-y-2 p-3">
          <div className="flex items-center justify-between gap-2">
            <Badge tone="muted" className="max-w-full truncate">
              {story.category?.name ?? 'Story'}
            </Badge>
            <span className="shrink-0 text-[11px] text-muted-foreground">
              {story.author.displayName}
            </span>
          </div>
          <p className="line-clamp-2 text-sm font-semibold leading-5 group-hover:underline">
            {story.title ?? 'Untitled story'}
          </p>
          {story.body ? (
            <p className="line-clamp-2 text-xs leading-5 text-muted-foreground">
              {story.body}
            </p>
          ) : null}
        </div>
      </Link>
    </li>
  )
}

function LoadingShelf() {
  return (
    <RiverShelf title="Explore" description="Candidates and stories worth a look">
      {Array.from({ length: 3 }).map((_, index) => (
        <li key={index} className="w-[min(78vw,16rem)] shrink-0 snap-start">
          <Skeleton className="h-44 w-full rounded-lg" />
        </li>
      ))}
    </RiverShelf>
  )
}

export function RiverDiscoveryShelves({ candidates, stories, isLoading }: Props) {
  if (isLoading && candidates.length === 0 && stories.length === 0) {
    return <LoadingShelf />
  }

  const storiesByCategory = new Map<string, { name: string; id?: string; items: Post[] }>()
  for (const story of stories) {
    const key = story.category?.id ?? 'uncategorized'
    const group = storiesByCategory.get(key) ?? {
      name: story.category?.name ?? 'More stories',
      id: story.category?.id,
      items: [],
    }
    group.items.push(story)
    storiesByCategory.set(key, group)
  }
  const storyGroups = [...storiesByCategory.values()]
    .sort((a, b) => b.items.length - a.items.length)
    .slice(0, 2)

  if (candidates.length === 0 && storyGroups.length === 0) return null

  return (
    <aside aria-label="Explore candidates and stories" className="space-y-7 py-7">
      {candidates.length > 0 ? (
        <RiverShelf
          title="Meet the candidates"
          description="Campaigns shaping the conversation"
          href="/campaigns"
        >
          {candidates.slice(0, 8).map((candidate) => (
            <CandidateCard key={candidate.id} candidate={candidate} />
          ))}
        </RiverShelf>
      ) : null}

      {storyGroups.map((group) => (
        <RiverShelf
          key={group.id ?? group.name}
          title={group.name}
          description="Stories from across the campaign network"
          href={group.id ? `/stories?category=${group.id}` : '/stories'}
        >
          {group.items.slice(0, 8).map((story) => (
            <StoryCard key={story.id} story={story} />
          ))}
        </RiverShelf>
      ))}
    </aside>
  )
}
