import { forwardRef, type ReactNode } from 'react'

export const FlowStep = forwardRef<
  HTMLHeadingElement,
  { title: string; description?: string; children: ReactNode }
>(function FlowStep({ title, description, children }, ref) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        {/* tabIndex + ref so FlowSurface can move focus here on step change
            — 08_DESIGN_SYSTEM_AND_ACCESSIBILITY.md "route changes set focus
            to the primary heading or task," applied to Flow step changes. */}
        <h2 ref={ref} tabIndex={-1} className="h2 outline-none">
          {title}
        </h2>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </div>
  )
})
