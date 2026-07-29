import type { FlowConfig } from '@/presentation/surfaces/flow/flow.types'
import type { ReactNode } from 'react'

export function buildLaunchFlowConfig(opts: {
  identityStep: ReactNode
  statementStep: ReactNode
  directionStep: ReactNode
  captureStep: ReactNode
  identityReady: boolean
  statementReady: boolean
  directionReady: boolean
}): FlowConfig {
  return {
    mode: 'finite',
    title: 'Launch campaign',
    completeLabel: 'Launch',
    steps: [
      {
        id: 'identity',
        title: 'Identity',
        description: 'Pick a unique @handle. Display name is optional.',
        content: opts.identityStep,
        canContinue: opts.identityReady,
      },
      {
        id: 'statement',
        title: 'Statement',
        description: 'Add a short platform statement and slogan.',
        content: opts.statementStep,
        canContinue: opts.statementReady,
      },
      {
        id: 'direction',
        title: 'Political direction',
        description: 'Share where you stand — shown on your public profile.',
        content: opts.directionStep,
        canContinue: opts.directionReady,
      },
      {
        id: 'intro',
        title: 'Intro video',
        description: 'Capture is stubbed for this slice — continue to launch.',
        content: opts.captureStep,
        canContinue: true,
      },
    ],
  }
}
