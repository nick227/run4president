import type { ReactNode } from 'react'
import { Card, CardContent } from '@/presentation/ui/layout/Card'

export function AuthenticationPanel({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-sm py-6">
      <Card>
        <CardContent className="py-6">{children}</CardContent>
      </Card>
    </div>
  )
}
