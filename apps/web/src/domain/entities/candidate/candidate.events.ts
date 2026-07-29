export type CandidateEventType =
  | 'candidate.created'
  | 'candidate.updated'
  | 'candidate.launched'

export type CandidateEvent = {
  type: CandidateEventType
  candidateId: string
  occurredAt: string
}
