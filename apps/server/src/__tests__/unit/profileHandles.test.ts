import { describe, expect, it } from 'vitest'
import { candidateHandleBase, isReservedCandidateHandle } from '../../lib/profileHandles'

describe('candidate profile handle namespace', () => {
  it.each(['vote', 'results', 'inbox', 'discover', 'candidates', 'community-votes'])(
    'reserves the canonical top-level word %s',
    (handle) => expect(isReservedCandidateHandle(handle)).toBe(true),
  )

  it('rejects an explicitly requested reserved handle', () => {
    expect(() => candidateHandleBase('A Candidate', 'vote')).toThrowError()
  })

  it('safely prefixes a reserved handle derived from a display name', () => {
    expect(candidateHandleBase('Vote')).toBe('user-vote')
  })
})
