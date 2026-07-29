import type { Candidate } from './candidate.model'

export function canEditCandidate(candidate: Candidate, userId: string): boolean {
  return candidate.ownerId === userId && candidate.status !== 'WITHDRAWN'
}

export function canLaunchCandidate(candidate: Candidate, userId: string): boolean {
  return candidate.ownerId === userId && candidate.status === 'DRAFT'
}

export function canReceiveVotes(candidate: Candidate): boolean {
  return candidate.status === 'ACTIVE'
}
