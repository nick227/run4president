import {
  useStartPollResponse,
  useSubmitPollAnswer,
  useCompletePollResponse,
} from '@project/sdk'

export function useStartPollResponseCommand(pollId: string) {
  return useStartPollResponse(pollId)
}

export function useSubmitPollAnswerCommand(pollId: string, responseId: string) {
  return useSubmitPollAnswer(pollId, responseId)
}

export function useCompletePollResponseCommand(pollId: string, responseId: string) {
  return useCompletePollResponse(pollId, responseId)
}
