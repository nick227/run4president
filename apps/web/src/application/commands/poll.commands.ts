import {
  useStartPollResponse,
  useSubmitPollAnswer,
  useCompletePollResponse,
  useCreatePoll,
  usePublishPoll,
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

export function useCreatePollCommand() {
  return useCreatePoll()
}

export function usePublishPollCommand(pollId: string) {
  return usePublishPoll(pollId)
}
