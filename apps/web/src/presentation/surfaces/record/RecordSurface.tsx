import { RecordSection } from './RecordSection'
import type { RecordSurfaceProps } from './record.types'
import { Skeleton } from '@/presentation/ui/feedback/Skeleton'

export function RecordSurface({ config, isLoading, errorMessage }: RecordSurfaceProps) {
  if (isLoading) return <Skeleton className="h-48 w-full" />
  if (errorMessage) return <p className="text-sm text-destructive">{errorMessage}</p>

  return (
    <div className="space-y-6">
      {config.hero ?? (
        <header className="page-header">
          <div className="min-w-0 space-y-1">
            <h1 className="h1">{config.title}</h1>
            {config.subtitle ? <p className="text-sm text-muted-foreground">{config.subtitle}</p> : null}
          </div>
          {config.headerActions ? (
            <div className="page-header-actions">{config.headerActions}</div>
          ) : null}
        </header>
      )}

      {config.sections.map((section) => (
        <RecordSection key={section.id} title={section.title}>
          {section.content}
        </RecordSection>
      ))}
    </div>
  )
}
