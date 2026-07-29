import { useInfiniteQuery } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export function useRiver(params?: { topicId?: string; partyId?: string; creatorCampaignId?: string; renderKind?: string; sourceEntityType?: string }) {
  return useInfiniteQuery({
    queryKey: ['river', params ?? {}],
    queryFn: async ({ pageParam }) => {
      const { data, error, response } = await getApiClient().GET('/river', {
        params: {
          query: {
            cursor: pageParam,
            limit: 20,
            topicId: params?.topicId,
            partyId: params?.partyId,
            creatorCampaignId: params?.creatorCampaignId,
            renderKind: params?.renderKind,
            sourceEntityType: params?.sourceEntityType,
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
