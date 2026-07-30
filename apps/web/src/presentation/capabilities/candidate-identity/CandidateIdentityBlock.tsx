import { BadgeCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Avatar } from '@/presentation/ui/layout/Avatar'
import { resolveMediaUrl } from '@/infrastructure/media/urls'
import { Badge } from '@/presentation/ui/layout/Badge'
import { NounLink } from '@/presentation/ui/navigation/NounLink'

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft',
  ACTIVE: 'Active',
  SUSPENDED_OWNER: 'Suspended',
  SUSPENDED_PLATFORM: 'Suspended by platform',
  WITHDRAWN: 'Withdrawn',
  ARCHIVED: 'Archived',
}

const STATUS_TONE: Record<string, 'success' | 'warning' | 'danger' | 'muted'> = {
  DRAFT: 'muted',
  ACTIVE: 'success',
  SUSPENDED_OWNER: 'warning',
  SUSPENDED_PLATFORM: 'danger',
  WITHDRAWN: 'muted',
  ARCHIVED: 'muted',
}

type CandidateIdentityBlockProps = {
  name: string
  handle: string
  status: string
  eyebrow?: string
  showStatus?: boolean
  verificationStatus?: string
  portraitUrl?: string | null
  location?: string | null
  partyLabel?: string | null
  /** When set, name + avatar are nouns linking to the campaign HQ. */
  nameHref?: string
  /** When set with partyLabel, party is a noun link. */
  partyHref?: string
  /** Set false when the parent renders the party noun separately. */
  showParty?: boolean
  size?: 'sm' | 'lg'
}

export function CandidateIdentityBlock({
  name,
  handle,
  status,
  eyebrow = 'Candidate for President',
  showStatus = true,
  verificationStatus,
  portraitUrl,
  location,
  partyLabel,
  nameHref,
  partyHref,
  showParty = true,
  size = 'sm',
}: CandidateIdentityBlockProps) {
  const isHero = size === 'lg'
  const statusLabel = STATUS_LABEL[status] ?? status
  const statusTone = STATUS_TONE[status] ?? 'muted'

  const avatar = (
    <Avatar
      src={portraitUrl ? resolveMediaUrl(portraitUrl) : null}
      name={name}
      size={isHero ? 'lg' : 'md'}
    />
  )
  const nameEl = isHero ? (
    <span className="display truncate">{name}</span>
  ) : nameHref ? (
    <NounLink to={nameHref} className="truncate text-base">
      {name}
    </NounLink>
  ) : (
    <span className="font-medium truncate">{name}</span>
  )

  const partyEl = partyLabel ? (
    partyHref ? (
      <NounLink to={partyHref} className="text-xs">
        {partyLabel}
      </NounLink>
    ) : (
      <span>{partyLabel}</span>
    )
  ) : (
    <span>Independent</span>
  )

  return (
    <div className={isHero ? 'flex items-start gap-4' : 'flex items-center gap-3'}>
      {nameHref && !isHero ? (
        <Link
          to={nameHref}
          className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {avatar}
        </Link>
      ) : (
        avatar
      )}
      <div className="min-w-0 space-y-1">
        {isHero ? (
          <p className="micro" aria-hidden="true">
            {eyebrow}
          </p>
        ) : null}
        <div className="flex items-center gap-1.5 flex-wrap">
          {isHero && nameHref ? (
            <NounLink to={nameHref} className="display truncate">
              {name}
            </NounLink>
          ) : (
            nameEl
          )}
          {verificationStatus === 'VERIFIED' ? (
            <BadgeCheck
              size={isHero ? 20 : 16}
              className="text-primary shrink-0"
              aria-label="Verified"
            />
          ) : null}
        </div>
        <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
          <span>@{handle}</span>
          {location ? <span>· {location}</span> : null}
          {showParty ? <span>· {partyEl}</span> : null}
        </div>
        {showStatus ? <Badge tone={statusTone}>{statusLabel}</Badge> : null}
      </div>
    </div>
  )
}
