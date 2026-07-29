import type { ReactNode } from 'react'
import { ActionLink } from '@/presentation/ui/forms/ActionLink'

// Kept at the established import path because River and profile both use
// this shared action. Post cards themselves now come exclusively from the
// real River projection.
export function ComposeLink({
  to,
  children = 'New post',
}: {
  to: 'river' | 'profile'
  children?: ReactNode
}) {
  return (
    <ActionLink to={`/compose?to=${to}`} className="primary-action">
      {children}
    </ActionLink>
  )
}
