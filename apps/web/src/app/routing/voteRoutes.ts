import type { InternalContestKind } from '@/domain/entities/contest/contest.presentation'
import { routePath, type RouteId } from './routeManifest'

type ContestRouteIntent = 'record' | 'manage'

export function contestRouteId(kind: InternalContestKind, intent: ContestRouteIntent = 'record'): RouteId {
  if (kind === 'OFFICE_ELECTION') {
    return intent === 'manage' ? 'vote.election.manage' : 'vote.election.record'
  }
  return intent === 'manage' ? 'vote.community.manage' : 'vote.community.record'
}

export function contestPath(kind: InternalContestKind, contestId: string, intent: ContestRouteIntent = 'record') {
  return routePath(contestRouteId(kind, intent), { contestId })
}
