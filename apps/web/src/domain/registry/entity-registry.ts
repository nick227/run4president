export const entityRegistry = {
  candidate: 'candidate',
  poll: 'poll',
  riverItem: 'river-item',
  user: 'user',
} as const

export type EntityKey = (typeof entityRegistry)[keyof typeof entityRegistry]
