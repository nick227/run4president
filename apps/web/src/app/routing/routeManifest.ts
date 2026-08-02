import { matchPath } from 'react-router-dom'

export type SectionId = 'home' | 'discover' | 'vote' | 'inbox' | 'me'
export type RouteAccess = 'public' | 'authenticated'

export type RouteId =
  | 'home.index'
  | 'home.stories'
  | 'home.story'
  | 'home.compose'
  | 'discover.index'
  | 'discover.parties'
  | 'discover.party'
  | 'discover.debates'
  | 'discover.debate'
  | 'discover.debate.create'
  | 'discover.candidate'
  | 'vote.index'
  | 'vote.elections'
  | 'vote.election.category'
  | 'vote.election.create'
  | 'vote.election.record'
  | 'vote.election.manage'
  | 'vote.president.term'
  | 'vote.community'
  | 'vote.community.create'
  | 'vote.community.record'
  | 'vote.community.manage'
  | 'vote.polls'
  | 'vote.poll.create'
  | 'vote.poll'
  | 'vote.poll.take'
  | 'vote.poll.response'
  | 'vote.results'
  | 'inbox.index'
  | 'inbox.invitations'
  | 'inbox.challenge'
  | 'me.index'
  | 'me.elections'
  | 'me.onboarding'
  | 'me.settings'
  | 'page.record'
  | 'auth.login'
  | 'auth.register'
  | 'auth.recover'
  | 'auth.recover.confirm'

export type RouteDefinition = {
  id: RouteId
  section: SectionId | null
  path: string
  label: string
  access: RouteAccess
  breadcrumb?: { parent?: RouteId }
  nav?: { primary?: boolean }
  navigable?: boolean
}

export const ROUTE_MANIFEST: readonly RouteDefinition[] = [
  { id: 'home.index', section: 'home', path: '/', label: 'Home', access: 'authenticated', nav: { primary: true } },
  { id: 'home.stories', section: 'home', path: '/stories', label: 'Stories', access: 'authenticated', breadcrumb: { parent: 'home.index' } },
  { id: 'home.story', section: 'home', path: '/posts/:postId', label: 'Story', access: 'authenticated', breadcrumb: { parent: 'home.stories' } },
  { id: 'home.compose', section: 'home', path: '/compose', label: 'Create', access: 'authenticated', breadcrumb: { parent: 'home.index' } },

  { id: 'discover.index', section: 'discover', path: '/discover', label: 'Discover', access: 'authenticated', breadcrumb: { parent: 'home.index' }, nav: { primary: true } },
  { id: 'discover.parties', section: 'discover', path: '/discover/parties', label: 'Parties', access: 'authenticated', breadcrumb: { parent: 'discover.index' } },
  { id: 'discover.party', section: 'discover', path: '/parties/:partyId', label: 'Party', access: 'authenticated', breadcrumb: { parent: 'discover.parties' } },
  { id: 'discover.debates', section: 'discover', path: '/discover/debates', label: 'Debates', access: 'authenticated', breadcrumb: { parent: 'discover.index' } },
  { id: 'discover.debate.create', section: 'discover', path: '/debates/new', label: 'Start a debate', access: 'authenticated', breadcrumb: { parent: 'discover.debates' } },
  { id: 'discover.debate', section: 'discover', path: '/debates/:debateId', label: 'Debate', access: 'authenticated', breadcrumb: { parent: 'discover.debates' } },
  { id: 'discover.candidate', section: 'discover', path: '/candidates/:handle', label: 'Candidate', access: 'public', breadcrumb: { parent: 'discover.index' } },

  { id: 'vote.index', section: 'vote', path: '/vote', label: 'Vote', access: 'public', breadcrumb: { parent: 'home.index' }, nav: { primary: true } },
  { id: 'vote.elections', section: 'vote', path: '/elections', label: 'Elections', access: 'public', breadcrumb: { parent: 'vote.index' } },
  { id: 'vote.election.category', section: 'vote', path: '/elections/categories/:categorySlug', label: 'Category', access: 'public', breadcrumb: { parent: 'vote.elections' } },
  { id: 'vote.election.create', section: 'vote', path: '/elections/new', label: 'Create election', access: 'authenticated', breadcrumb: { parent: 'vote.elections' } },
  { id: 'vote.election.manage', section: 'vote', path: '/elections/:contestId/manage', label: 'Manage', access: 'authenticated', breadcrumb: { parent: 'vote.elections' } },
  { id: 'vote.president.term', section: 'vote', path: '/elections/president/:electionId', label: 'Presidential term', access: 'public', breadcrumb: { parent: 'vote.elections' } },
  { id: 'vote.election.record', section: 'vote', path: '/elections/:contestId', label: 'Election', access: 'public', breadcrumb: { parent: 'vote.elections' } },
  { id: 'vote.community', section: 'vote', path: '/community-votes', label: 'Community votes', access: 'public', breadcrumb: { parent: 'vote.index' } },
  { id: 'vote.community.create', section: 'vote', path: '/community-votes/new', label: 'Create community vote', access: 'authenticated', breadcrumb: { parent: 'vote.community' } },
  { id: 'vote.community.manage', section: 'vote', path: '/community-votes/:contestId/manage', label: 'Manage', access: 'authenticated', breadcrumb: { parent: 'vote.community' } },
  { id: 'vote.community.record', section: 'vote', path: '/community-votes/:contestId', label: 'Community vote', access: 'public', breadcrumb: { parent: 'vote.community' } },
  { id: 'vote.polls', section: 'vote', path: '/polls', label: 'Polls', access: 'public', breadcrumb: { parent: 'vote.index' } },
  { id: 'vote.poll.create', section: 'vote', path: '/polls/new', label: 'Create poll', access: 'authenticated', breadcrumb: { parent: 'vote.polls' } },
  { id: 'vote.poll.take', section: 'vote', path: '/polls/:pollId/take', label: 'Respond', access: 'authenticated', breadcrumb: { parent: 'vote.polls' } },
  { id: 'vote.poll.response', section: 'vote', path: '/polls/:pollId/my-response', label: 'Your response', access: 'authenticated', breadcrumb: { parent: 'vote.polls' } },
  { id: 'vote.poll', section: 'vote', path: '/polls/:pollId', label: 'Poll', access: 'public', breadcrumb: { parent: 'vote.polls' } },
  { id: 'vote.results', section: 'vote', path: '/results', label: 'Results', access: 'public', breadcrumb: { parent: 'vote.index' } },

  { id: 'inbox.index', section: 'inbox', path: '/inbox', label: 'Inbox', access: 'authenticated', breadcrumb: { parent: 'home.index' }, nav: { primary: true } },
  { id: 'inbox.invitations', section: 'inbox', path: '/inbox/election-invitations', label: 'Election invitations', access: 'authenticated', breadcrumb: { parent: 'inbox.index' } },
  { id: 'inbox.challenge', section: 'inbox', path: '/challenges/:challengeId', label: 'Invitation', access: 'authenticated', breadcrumb: { parent: 'inbox.index' } },

  { id: 'me.index', section: 'me', path: '/me', label: 'Me', access: 'authenticated', breadcrumb: { parent: 'home.index' }, nav: { primary: true } },
  { id: 'me.elections', section: 'me', path: '/me/elections', label: 'Your elections', access: 'authenticated', breadcrumb: { parent: 'me.index' } },
  { id: 'me.onboarding', section: 'me', path: '/onboarding', label: 'Create campaign', access: 'authenticated', breadcrumb: { parent: 'me.index' } },
  { id: 'me.settings', section: 'me', path: '/settings/profile', label: 'Campaign settings', access: 'authenticated', breadcrumb: { parent: 'me.index' } },

  { id: 'page.record', section: 'home', path: '/pages/:slug', label: 'Page', access: 'authenticated', breadcrumb: { parent: 'home.index' } },
  { id: 'auth.login', section: null, path: '/login', label: 'Sign in', access: 'public', navigable: false },
  { id: 'auth.register', section: null, path: '/register', label: 'Register', access: 'public', navigable: false },
  { id: 'auth.recover.confirm', section: null, path: '/auth/recover/confirm', label: 'Reset password', access: 'public', navigable: false },
  { id: 'auth.recover', section: null, path: '/auth/recover', label: 'Recover account', access: 'public', navigable: false },
] as const

const routesById = new Map(ROUTE_MANIFEST.map((route) => [route.id, route]))

export const PRIMARY_SECTIONS = ROUTE_MANIFEST.filter(
  (route): route is RouteDefinition & { section: SectionId } => Boolean(route.nav?.primary && route.section),
)

export function resolveRoute(pathname: string): RouteDefinition | undefined {
  return ROUTE_MANIFEST
    .filter((route) => matchPath({ path: route.path, end: true }, pathname))
    .sort((left, right) => routeSpecificity(right.path) - routeSpecificity(left.path))[0]
}

export function routeDefinition(id: RouteId) {
  const route = routesById.get(id)
  if (!route) throw new Error(`Unknown route id: ${id}`)
  return route
}

export function routePath(id: RouteId, params: Record<string, string | number> = {}) {
  const route = routeDefinition(id)
  return route.path.replace(/:([A-Za-z0-9_]+)/g, (_, key: string) => {
    const value = params[key]
    if (value === undefined || value === null || value === '') {
      throw new Error(`Missing route parameter ${key} for ${id}`)
    }
    return encodeURIComponent(String(value))
  })
}

function routeSpecificity(path: string) {
  const segments = path.split('/').filter(Boolean)
  const staticSegments = segments.filter((segment) => !segment.startsWith(':')).length
  return staticSegments * 100 + segments.length
}

export function resolveSection(pathname: string, ownCandidatePath?: string | null): SectionId | null {
  if (ownCandidatePath === pathname) return 'me'
  return resolveRoute(pathname)?.section ?? null
}

export function routeBreadcrumbs(pathname: string) {
  const current = resolveRoute(pathname)
  if (!current) return []

  const trail: RouteDefinition[] = []
  const visited = new Set<RouteId>()
  let route: RouteDefinition | undefined = current
  while (route && !visited.has(route.id)) {
    trail.unshift(route)
    visited.add(route.id)
    route = route.breadcrumb?.parent ? routesById.get(route.breadcrumb.parent) : undefined
  }

  return trail.map((item) => ({
    label: item.label,
    to: item.id === current.id ? undefined : item.path.includes(':') ? undefined : item.path,
  }))
}
