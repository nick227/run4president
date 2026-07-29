import type { FlowConfig } from '@/presentation/surfaces/flow/flow.types'
import type { ReactNode } from 'react'

export function buildPollParticipationFlowConfig(opts: {
  questionSteps: Array<{ id: string; title: string; content: ReactNode; canContinue: boolean }>
}): FlowConfig {
  return {
    mode: 'finite',
    title: 'Poll participation',
    completeLabel: 'Submit poll',
    steps: opts.questionSteps,
  }
}
