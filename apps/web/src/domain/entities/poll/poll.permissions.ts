import type { Poll } from './poll.model'

export function canParticipateInPoll(poll: Poll): boolean {
  return poll.status === 'ACTIVE'
}
