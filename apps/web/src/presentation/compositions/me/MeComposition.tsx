import { Link, useNavigate } from 'react-router-dom'
import { LogOut, Settings, UserRound, Vote } from 'lucide-react'
import { useCurrentUserQuery } from '@/application/queries/auth.queries'
import { useLogoutCommand } from '@/application/commands/auth.commands'
import { Button } from '@/presentation/ui/forms/Button'
import { usePageBreadcrumbs } from '@/presentation/ui/navigation/SiteBreadcrumbs'
import { routePath } from '@/app/routing/routeManifest'
import { candidateProfilePath } from '@/domain/entities/candidate/candidate.links'

export function MeComposition() {
  const me = useCurrentUserQuery()
  const logout = useLogoutCommand()
  const navigate = useNavigate()
  const handle = me.data?.data?.campaignHandle
  usePageBreadcrumbs([{ label: 'Me' }])

  const links = [
    { label: handle ? 'Public profile' : 'Create campaign', description: handle ? 'View your public candidate profile.' : 'Launch your campaign profile.', to: handle ? candidateProfilePath(handle) : '/onboarding', icon: UserRound },
    { label: 'Campaign settings', description: 'Edit your profile and campaign details.', to: '/settings/profile', icon: Settings },
    { label: 'My elections', description: 'Manage elections you created.', to: routePath('me.elections'), icon: Vote },
  ]

  return <div className="space-y-6"><header className="space-y-2"><p className="micro">Account</p><h1 className="h1">Me</h1><p className="text-sm text-muted-foreground">Your public identity, campaign, settings, and account actions.</p></header><div className="divide-y divide-border overflow-hidden rounded-lg border border-border">{links.map(({ icon: Icon, ...item }) => <Link key={item.to} to={item.to} className="flex items-start gap-3 p-4 transition-colors hover:bg-muted/50"><Icon size={20} className="mt-0.5 shrink-0" /><span><span className="block font-medium">{item.label}</span><span className="block text-sm text-muted-foreground">{item.description}</span></span></Link>)}</div><Button variant="outline" className="w-full justify-start gap-2" loading={logout.isPending} onClick={async () => { await logout.mutateAsync(); navigate('/login', { replace: true }) }}><LogOut size={18} />Log out</Button></div>
}
