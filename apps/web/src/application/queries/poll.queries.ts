import { useMyPollResponse, usePoll, usePollBySlug, usePolls } from '@project/sdk'
import type { Poll, PollQuestion, PollSummary } from '@/domain/entities/poll/poll.model'

export function usePollQuery(pollId: string) {
  return usePoll(pollId)
}

export function usePollBySlugQuery(slug: string) {
  return usePollBySlug(slug)
}

export function usePollDirectoryQuery(params?: {
  status?: Poll['status']
  ownerCampaignId?: string
  ownerPartyId?: string
}) {
  return usePolls(params)
}

export function useMyPollResponseQuery(pollId: string) {
  return useMyPollResponse(pollId)
}

export function mapPollSummary(data: {
  id: string
  purpose?: string | null
  status: PollSummary['status']
  ownerType: PollSummary['ownerType']
  ownerCampaignId?: string | null
  ownerPartyId?: string | null
  slug?: string | null
  questions?: unknown[]
}): PollSummary {
  return {
    id: data.id,
    purpose: data.purpose,
    status: data.status,
    ownerType: data.ownerType,
    ownerCampaignId: data.ownerCampaignId,
    ownerPartyId: data.ownerPartyId,
    slug: data.slug ?? null,
    questionCount: data.questions?.length ?? 0,
  }
}

export function mapPoll(data: {
  id: string
  purpose?: string | null
  description?: string | null
  thumbnailMediaUrl?: string | null
  status: Poll['status']
  ownerType: Poll['ownerType']
  ownerCampaignId?: string | null
  slug?: string | null
  allowRevision?: boolean
  allowPartialCompletion?: boolean
  questions?: Array<{
    id: string
    pollId: string
    questionVersionId: string
    order: number
    config?: { maxSelections?: number } | null
    question?: {
      wording?: string
      answerType?: string
      options?: Array<{ value?: string; label?: string; imageUrl?: string | null }> | null
    } | null
  }>
}): Poll {
  const questions: PollQuestion[] = (data.questions ?? []).map((q) => ({
    id: q.id,
    pollId: q.pollId,
    questionVersionId: q.questionVersionId,
    order: q.order,
    config: q.config ?? null,
    wording: q.question?.wording,
    answerType: q.question?.answerType,
    options: q.question?.options?.map((o) => ({
      value: o.value ?? '',
      label: o.label ?? o.value ?? '',
      imageUrl: o.imageUrl ?? null,
    })) ?? null,
  }))
  return {
    id: data.id,
    purpose: data.purpose,
    description: data.description ?? null,
    thumbnailMediaUrl: data.thumbnailMediaUrl ?? null,
    status: data.status,
    ownerType: data.ownerType,
    ownerCampaignId: data.ownerCampaignId ?? null,
    slug: data.slug ?? null,
    allowRevision: data.allowRevision ?? false,
    allowPartialCompletion: data.allowPartialCompletion ?? true,
    questions,
  }
}
