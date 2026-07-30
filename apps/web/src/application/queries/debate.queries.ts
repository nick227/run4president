import { useDebate, useDebates, useDebateTranscript } from '@project/sdk'
import type { Debate } from '@/domain/entities/debate/debate.model'

export function useDebateQuery(debateId: string) {
  return useDebate(debateId)
}

export function useDebatesQuery(params?: {
  campaignId?: string
  status?: 'SCHEDULED' | 'LIVE' | 'INTERRUPTED' | 'COMPLETED' | 'ARCHIVED' | 'CANCELED'
}) {
  return useDebates(params)
}

export function useDebateTranscriptQuery(debateId: string) {
  return useDebateTranscript(debateId)
}

export function mapDebate(data: {
  id: string
  challengeId?: string | null
  initiatorCampaignId?: string | null
  title?: string
  description?: string | null
  thumbnailMediaId?: string | null
  thumbnailMediaUrl?: string | null
  durationMinutes?: number
  format: string
  status: string
  startAt?: string | null
  startedAt?: string | null
  endedAt?: string | null
  topicId?: string | null
  visibility?: string
  moderationState?: string
  participants?: Array<{ campaignId?: string; status?: string; publicName?: string | null; ownerId?: string | null; isMuted?: boolean }>
  version: number
}): Debate {
  return {
    id: data.id,
    challengeId: data.challengeId,
    initiatorCampaignId: data.initiatorCampaignId,
    title: data.title ?? '',
    description: data.description,
    thumbnailMediaId: data.thumbnailMediaId,
    thumbnailMediaUrl: data.thumbnailMediaUrl,
    durationMinutes: data.durationMinutes ?? 60,
    format: data.format,
    status: data.status,
    startAt: data.startAt,
    startedAt: data.startedAt,
    endedAt: data.endedAt,
    topicId: data.topicId,
    visibility: data.visibility,
    moderationState: data.moderationState,
    currentRound: (data as { currentRound?: number }).currentRound ?? 1,
    roundEndsAt: (data as { roundEndsAt?: string | null }).roundEndsAt,
    activeSpeakerId: (data as { activeSpeakerId?: string | null }).activeSpeakerId,
    reactionCounts: (data as { reactionCounts?: Record<string, number> }).reactionCounts ?? {},
    viewerCount: (data as { viewerCount?: number }).viewerCount ?? 0,
    participants: (data.participants ?? [])
      .filter((p): p is { campaignId: string; status: string; publicName?: string | null; ownerId?: string | null; isMuted?: boolean } =>
        Boolean(p.campaignId && p.status),
      )
      .map((p) => ({
        campaignId: p.campaignId,
        status: p.status,
        publicName: p.publicName ?? undefined,
        ownerId: p.ownerId ?? undefined,
        isMuted: p.isMuted,
      })),
    version: data.version,
  }
}
