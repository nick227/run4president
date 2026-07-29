import {
  useCurrentPresident,
  useElection,
  useElectionCandidates,
  useElectionResults,
  useElections,
} from '@project/sdk'
import type { Election } from '@/domain/entities/election/election.model'

export function useElectionsQuery(params?: {
  kind?: Election['kind']
  partyId?: string
  status?: Election['status']
}) {
  return useElections(params)
}

export function useElectionQuery(electionId: string) {
  return useElection(electionId)
}

export function useElectionCandidatesQuery(electionId: string) {
  return useElectionCandidates(electionId)
}

export function useElectionResultsQuery(electionId: string) {
  return useElectionResults(electionId)
}

export function useCurrentPresidentQuery() {
  return useCurrentPresident()
}
