import type { ReactNode } from 'react'

export type FlowMode = 'finite' | 'branching' | 'resumable' | 'continuous'

export type FlowStepConfig = {
  id: string
  title: string
  description?: string
  content: ReactNode
  canContinue?: boolean
}

export type FlowConfig = {
  mode: FlowMode
  title: string
  steps: FlowStepConfig[]
  completeLabel?: string
}

export type FlowSurfaceProps = {
  config: FlowConfig
  currentStepId: string
  onBack?: () => void
  onContinue: () => void | Promise<void>
  onComplete?: () => void | Promise<void>
  isSubmitting?: boolean
}
