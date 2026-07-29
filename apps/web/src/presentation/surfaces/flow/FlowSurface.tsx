import { useEffect, useRef } from 'react'
import { FlowStep } from './FlowStep'
import type { FlowSurfaceProps } from './flow.types'
import { Button } from '@/presentation/ui/forms/Button'

export function FlowSurface({
  config,
  currentStepId,
  onBack,
  onContinue,
  onComplete,
  isSubmitting,
  continueFormId,
}: FlowSurfaceProps) {
  const index = config.steps.findIndex((step) => step.id === currentStepId)
  const step = config.steps[index]
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus()
  }, [currentStepId])

  if (!step) return null

  const isLast = index === config.steps.length - 1
  const canContinue = step.canContinue !== false

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="micro" aria-live="polite">
          Step {index + 1} of {config.steps.length}
        </p>
        <h1 className="h1">{config.title}</h1>
      </div>

      <FlowStep ref={headingRef} title={step.title} description={step.description}>
        {step.content}
      </FlowStep>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:gap-3 pt-2">
        {index > 0 && onBack ? (
          <Button variant="outline" className="primary-action sm:w-auto" onClick={onBack} disabled={isSubmitting}>
            Back
          </Button>
        ) : null}
        {isLast ? (
          <Button
            size="lg"
            className="primary-action flex-1"
            loading={isSubmitting}
            disabled={!canContinue}
            onClick={onComplete ?? onContinue}
          >
            {config.completeLabel ?? 'Finish'}
          </Button>
        ) : continueFormId ? (
          <Button
            type="submit"
            form={continueFormId}
            size="lg"
            className="primary-action flex-1"
            loading={isSubmitting}
            disabled={!canContinue || isSubmitting}
          >
            Continue
          </Button>
        ) : (
          <Button
            size="lg"
            className="primary-action flex-1"
            disabled={!canContinue || isSubmitting}
            onClick={onContinue}
          >
            Continue
          </Button>
        )}
      </div>
    </div>
  )
}
