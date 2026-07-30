import type { ReactNode } from 'react'
import { formatRelativeTime } from '@/lib/formatRelativeTime'

/**
 * River-style identity eyebrow for directory rows: owner · type · relative time.
 * Keeps denser directory spacing — not River's taller CreatorBlock.
 */
export function DirectoryEyebrow({
  owner,
  typeLabel,
  at,
}: {
  owner: ReactNode
  typeLabel: string
  at?: string | null
}) {
  return (
    <p className="directory-meta flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <span className="font-medium text-foreground">{owner}</span>
      <span aria-hidden="true">·</span>
      <span>{typeLabel}</span>
      {at ? (
        <>
          <span aria-hidden="true">·</span>
          <time dateTime={at} title={new Date(at).toLocaleString()}>
            {formatRelativeTime(at)}
          </time>
        </>
      ) : null}
    </p>
  )
}
