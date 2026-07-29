import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export function useElections(params?: {
  kind?: 'PRESIDENTIAL_RANKING' | 'PARTY_LEADERSHIP'
  partyId?: string
  status?: 'SCHEDULED' | 'OPEN' | 'CLOSED' | 'CERTIFIED' | 'CANCELED'
}) {
  return useInfiniteQuery({
    queryKey: ['elections', 'list', params ?? {}],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/elections', {
        params: {
          query: {
            cursor: pageParam,
            limit: 20,
            kind: params?.kind,
            partyId: params?.partyId,
            status: params?.status,
          },
        },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    initialPageParam: undefined as string | undefined,
  })
}

export function useElection(electionId: string) {
  return useQuery({
    queryKey: ['election', electionId],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/elections/{electionId}', {
        params: { path: { electionId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(electionId),
  })
}

export function useElectionCandidates(electionId: string) {
  return useQuery({
    queryKey: ['election', electionId, 'candidates'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/elections/{electionId}/candidates', {
        params: { path: { electionId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(electionId),
  })
}

export function useElectionResults(electionId: string) {
  return useQuery({
    queryKey: ['election', electionId, 'results'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/elections/{electionId}/results', {
        params: { path: { electionId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    enabled: Boolean(electionId),
  })
}

export function useCurrentPresident() {
  return useQuery({
    queryKey: ['current-president'],
    queryFn: async () => {
      // Unlike every other hook here, this one doesn't check `error` —
      // getCurrentPresident is public with zero parameters and declares no
      // 4xx response in the spec (there's no real failure mode to
      // document), so openapi-fetch types `error` as `never` and a
      // `throwApiError` call wouldn't even compile.
      const { data } = await getApiClient().GET('/elections/current-president')
      return data!
    },
  })
}
