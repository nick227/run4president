import { ActionLink } from '@/presentation/ui/forms/ActionLink'

export function NotFoundComposition({ title = 'Page not found' }: { title?: string }) {
  return <div className="space-y-4 py-12 text-center"><div className="space-y-2"><p className="micro">404</p><h1 className="h1">{title}</h1><p className="text-sm text-muted-foreground">The address may be incorrect, or the page may no longer exist.</p></div><ActionLink to="/" variant="outline">Go to Home</ActionLink></div>
}
