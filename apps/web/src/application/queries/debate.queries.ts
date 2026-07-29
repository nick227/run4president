import { useDebate } from '@project/sdk'
import type { Debate } from '@/domain/entities/debate/debate.model'

export function useDebateQuery(debateId: string) {
  return useDebate(debateId)
}

export function mapDebate(data: {
  id: string
  format: string
  status: string
  startAt?: string | null
  topicId?: string | null
  participants?: Array<{ campaignId?: string; status?: string; publicName?: string | null }>
  version: number
}): Debate {
  return {
    id: data.id,
    format: data.format,
    status: data.status,
    startAt: data.startAt,
    topicId: data.topicId,
    participants: (data.participants ?? [])
      .filter((p): p is { campaignId: string; status: string; publicName?: string | null } =>
        Boolean(p.campaignId && p.status),
      )
      .map((p) => ({
        campaignId: p.campaignId,
        status: p.status,
        publicName: p.publicName ?? undefined,
      })),
    version: data.version,
  }
}
