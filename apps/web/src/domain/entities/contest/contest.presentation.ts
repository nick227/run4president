import type { Contest } from './contest.model'

export type InternalContestKind = Contest['kind']
export type PublicVoteType = 'ELECTION' | 'CHOICE' | 'RANKING' | 'AWARD' | 'BRACKET'

export type PublicVoteTypeDefinition = {
  type: PublicVoteType
  label: string
  pluralLabel: string
  description: string
  optionLabel: string
  optionPluralLabel: string
}

export const PUBLIC_VOTE_TYPES: Record<InternalContestKind, PublicVoteTypeDefinition> = {
  OFFICE_ELECTION: {
    type: 'ELECTION',
    label: 'Election',
    pluralLabel: 'Elections',
    description: 'Select a campaign to hold an office or title.',
    optionLabel: 'candidate',
    optionPluralLabel: 'candidates',
  },
  PREFERENCE: {
    type: 'CHOICE',
    label: 'Choice',
    pluralLabel: 'Choices',
    description: 'Choose one preferred option from a public ballot.',
    optionLabel: 'option',
    optionPluralLabel: 'options',
  },
  RANKING: {
    type: 'RANKING',
    label: 'Ranking',
    pluralLabel: 'Rankings',
    description: 'Build a community ranking from the available options.',
    optionLabel: 'option',
    optionPluralLabel: 'options',
  },
  AWARD: {
    type: 'AWARD',
    label: 'Award',
    pluralLabel: 'Awards',
    description: 'Select the option that should receive a community award.',
    optionLabel: 'nominee',
    optionPluralLabel: 'nominees',
  },
}

export const PUBLIC_VOTE_KIND_ORDER: readonly InternalContestKind[] = [
  'OFFICE_ELECTION',
  'PREFERENCE',
  'AWARD',
  'RANKING',
]

/** Reserved public type for a future mechanism; no persistence enum maps to it yet. */
export const BRACKET_VOTE_TYPE: PublicVoteTypeDefinition = {
  type: 'BRACKET',
  label: 'Bracket',
  pluralLabel: 'Brackets',
  description: 'Advance options through head-to-head rounds.',
  optionLabel: 'entry',
  optionPluralLabel: 'entries',
}

export function publicVoteType(kind: InternalContestKind) {
  return PUBLIC_VOTE_TYPES[kind]
}
