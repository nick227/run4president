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
  description?: string | null
  thumbnailMediaUrl?: string | null
  status: PollSummary['status']
  ownerType: PollSummary['ownerType']
  ownerCampaignId?: string | null
  ownerPartyId?: string | null
  slug?: string | null
  startAt?: string | null
  allowRevision?: boolean
  resultVisibility?: PollSummary['resultVisibility']
  questions?: Array<{
    id: string
    pollId: string
    questionVersionId: string
    order: number
    config?: { maxSelections?: number } | null
    question?: {
      code?: string
      wording?: string
      answerType?: string
      options?: Array<{
        value?: string
        label?: string
        shortLabel?: string
        imageUrl?: string | null
      }> | null
    } | null
  }>
}): PollSummary {
  const questions: PollQuestion[] = (data.questions ?? []).map((q) => ({
    id: q.id,
    pollId: q.pollId,
    questionVersionId: q.questionVersionId,
    order: q.order,
    config: q.config ?? null,
    code: q.question?.code,
    wording: q.question?.wording,
    answerType: q.question?.answerType,
    options: q.question?.options?.map((option) => ({
      value: option.value ?? '',
      label: option.label ?? option.value ?? '',
      shortLabel: option.shortLabel,
      imageUrl: option.imageUrl ?? null,
    })) ?? null,
  }))

  return {
    id: data.id,
    purpose: data.purpose,
    description: data.description ?? null,
    thumbnailMediaUrl: data.thumbnailMediaUrl ?? null,
    status: data.status,
    ownerType: data.ownerType,
    ownerCampaignId: data.ownerCampaignId,
    ownerPartyId: data.ownerPartyId,
    slug: data.slug ?? null,
    startAt: data.startAt ?? null,
    questionCount: questions.length,
    allowRevision: data.allowRevision ?? false,
    resultVisibility: data.resultVisibility ?? 'ON_CLOSE',
    questions,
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
      code?: string
      wording?: string
      answerType?: string
      options?: Array<{
        value?: string
        label?: string
        shortLabel?: string
        imageUrl?: string | null
      }> | null
    } | null
  }>
}): Poll {
  const questions: PollQuestion[] = (data.questions ?? []).map((q) => ({
    id: q.id,
    pollId: q.pollId,
    questionVersionId: q.questionVersionId,
    order: q.order,
    config: q.config ?? null,
    code: q.question?.code,
    wording: q.question?.wording,
    answerType: q.question?.answerType,
    options: q.question?.options?.map((o) => ({
      value: o.value ?? '',
      label: o.label ?? o.value ?? '',
      shortLabel: o.shortLabel,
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
