import { describe, expect, it } from 'vitest'
import { LEGACY_REDIRECTS } from './legacyRedirects'
import { ROUTE_MANIFEST, routePath, type RouteId } from './routeManifest'

const routeIds = new Set(ROUTE_MANIFEST.map((route) => route.id))

describe('route manifest invariants', () => {
  it('has unique route ids and canonical patterns', () => {
    expect(routeIds.size).toBe(ROUTE_MANIFEST.length)
    const normalizedPatterns = ROUTE_MANIFEST.map((route) => route.path.replace(/:[^/]+/g, ':param'))
    expect(new Set(normalizedPatterns).size).toBe(ROUTE_MANIFEST.length)
  })

  it('has valid breadcrumb parents and no cycles', () => {
    const byId = new Map(ROUTE_MANIFEST.map((route) => [route.id, route]))
    for (const route of ROUTE_MANIFEST) {
      if (route.breadcrumb?.parent) expect(byId.has(route.breadcrumb.parent)).toBe(true)
      const visited = new Set<RouteId>()
      let current = route
      while (current.breadcrumb?.parent) {
        expect(visited.has(current.id)).toBe(false)
        visited.add(current.id)
        current = byId.get(current.breadcrumb.parent)!
      }
    }
  })

  it('assigns every navigable route to a section', () => {
    for (const route of ROUTE_MANIFEST) {
      if (route.navigable !== false) expect(route.section).not.toBeNull()
    }
  })

  it('keeps compatibility aliases outside the manifest and targets canonical routes', () => {
    const canonicalPatterns = new Set(ROUTE_MANIFEST.map((route) => route.path))
    for (const redirect of LEGACY_REDIRECTS) {
      expect(canonicalPatterns.has(redirect.from)).toBe(false)
      const targets = typeof redirect.to === 'string'
        ? [redirect.to]
        : [redirect.to.election, redirect.to.communityVote]
      for (const target of targets) expect(routeIds.has(target)).toBe(true)
    }
  })

  it('generates encoded paths by route id', () => {
    expect(routePath('vote.community.record', { contestId: 'choice/2026' })).toBe('/community-votes/choice%2F2026')
    expect(() => routePath('vote.poll', {})).toThrow(/Missing route parameter pollId/)
  })

  it('keeps Vote reads public and Vote actions authenticated', () => {
    const byId = new Map(ROUTE_MANIFEST.map((route) => [route.id, route]))
    const publicReads: RouteId[] = [
      'vote.index',
      'vote.elections',
      'vote.election.category',
      'vote.president.term',
      'vote.election.record',
      'vote.community',
      'vote.community.record',
      'vote.polls',
      'vote.poll',
      'vote.results',
    ]
    const authenticatedActions: RouteId[] = [
      'vote.election.create',
      'vote.election.manage',
      'vote.community.create',
      'vote.community.manage',
      'vote.poll.create',
      'vote.poll.take',
      'vote.poll.response',
    ]

    for (const id of publicReads) expect(byId.get(id)?.access).toBe('public')
    for (const id of authenticatedActions) expect(byId.get(id)?.access).toBe('authenticated')
  })
})
