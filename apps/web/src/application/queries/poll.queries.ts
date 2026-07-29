import { useMyPollResponse, usePoll, usePollBySlug, usePolls, useQuestions } from '@project/sdk'
import type { Poll, PollQuestion, PollSummary, QuestionBankItem } from '@/domain/entities/poll/poll.model'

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

export function useQuestionBankQuery(params?: { q?: string }) {
  return useQuestions({ status: 'ACTIVE', locale: 'en', ...params })
}

export function mapQuestionBankItem(data: {
  id: string
  code: string
  version: number
  wording: string
  answerType: string
  options?: Array<{ value?: string; label?: string }> | null
  topicId?: string | null
  status: string
}): QuestionBankItem {
  return {
    id: data.id,
    code: data.code,
    version: data.version,
    wording: data.wording,
    answerType: data.answerType,
    options: data.options?.map((o) => ({ value: o.value ?? '', label: o.label ?? o.value ?? '' })) ?? null,
    topicId: data.topicId,
    status: data.status,
  }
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
    question?: {
      wording?: string
      answerType?: string
      options?: Array<{ value?: string; label?: string }> | null
    } | null
  }>
}): Poll {
  const questions: PollQuestion[] = (data.questions ?? []).map((q) => ({
    id: q.id,
    pollId: q.pollId,
    questionVersionId: q.questionVersionId,
    order: q.order,
    wording: q.question?.wording,
    answerType: q.question?.answerType,
    options: q.question?.options?.map((o) => ({
      value: o.value ?? '',
      label: o.label ?? o.value ?? '',
    })) ?? null,
  }))
  return {
    id: data.id,
    purpose: data.purpose,
    status: data.status,
    ownerType: data.ownerType,
    ownerCampaignId: data.ownerCampaignId ?? null,
    slug: data.slug ?? null,
    allowRevision: data.allowRevision ?? false,
    allowPartialCompletion: data.allowPartialCompletion ?? true,
    questions,
  }
}
