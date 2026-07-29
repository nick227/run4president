import type { ReactNode } from 'react'

export function RecordSection({
  title,
  children,
}: {
  title?: string
  children: ReactNode
}) {
  return (
    <section className="space-y-2">
      {title ? <h2 className="h2">{title}</h2> : null}
      <div>{children}</div>
    </section>
  )
}
