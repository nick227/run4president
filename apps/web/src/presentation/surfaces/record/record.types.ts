import type { ReactNode } from 'react'

export type RecordVariant =
  | 'public'
  | 'owner'
  | 'member'
  | 'moderator'
  | 'scheduled'
  | 'archived'
  | 'summary'
  | 'overlay'

export type RecordSectionConfig = {
  id: string
  title?: string
  content: ReactNode
}

export type RecordConfig = {
  variant: RecordVariant
  title: string
  subtitle?: string
  headerActions?: ReactNode
  /**
   * Replaces the default title/subtitle/headerActions header block entirely
   * when present. For compositions needing more than a text header — the
   * candidate headquarters hero being the reference case
   * (08_DESIGN_SYSTEM_AND_ACCESSIBILITY.md "highest-scrutiny compositions").
   * `title` stays required even when `hero` is set, as a fallback and for
   * consistency with record types that never need one (e.g. Poll).
   */
  hero?: ReactNode
  sections: RecordSectionConfig[]
}

export type RecordSurfaceProps = {
  config: RecordConfig
  isLoading?: boolean
  errorMessage?: string | null
}
