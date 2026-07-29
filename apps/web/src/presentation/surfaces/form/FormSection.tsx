import type { ReactNode } from 'react'

export function FormSection({
  title,
  description,
  children,
}: {
  title?: string
  description?: string
  children: ReactNode
}) {
  return (
    <section className="space-y-3">
      {(title || description) && (
        <div className="space-y-1">
          {title ? <h2 className="text-sm font-medium">{title}</h2> : null}
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
      )}
      {children}
    </section>
  )
}
