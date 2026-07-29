import type { ReactNode } from 'react'
import { Card, CardContent } from '@/presentation/ui/layout/Card'

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm space-y-6">
        <Card>
          <CardContent className="py-6">{children}</CardContent>
        </Card>
      </div>
    </div>
  )
}
