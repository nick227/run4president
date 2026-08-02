import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { injectPreviewMetadata } from './injectHtml'
import { isPreviewableSpaPath, resolvePreview } from './resolvePreview'
import {
  getPreviewOrigins,
  loadIndexHtmlTemplate,
  resolveWebDistDir,
  shouldServeSpaHtml,
} from './spaHtml'
import { CampaignService } from '../services/CampaignService'
import { isReservedCandidateHandle } from '../lib/profileHandles'
import { genericUnavailablePreview, homePreview } from './defaults'
import { ContestService } from '../services/ContestService'
import { ElectionService } from '../services/ElectionService'

const campaignService = new CampaignService()
const contestService = new ContestService()
const electionService = new ElectionService()
const LEGACY_HANDLE_MISS_TTL_MS = 5 * 60_000
const LEGACY_HANDLE_MISS_LIMIT = 2_000
const legacyHandleMisses = new Map<string, number>()

function isCachedLegacyHandleMiss(handle: string) {
  const expiresAt = legacyHandleMisses.get(handle)
  if (!expiresAt) return false
  if (expiresAt <= Date.now()) {
    legacyHandleMisses.delete(handle)
    return false
  }
  return true
}

function cacheLegacyHandleMiss(handle: string) {
  if (legacyHandleMisses.size >= LEGACY_HANDLE_MISS_LIMIT) {
    const oldest = legacyHandleMisses.keys().next().value
    if (oldest) legacyHandleMisses.delete(oldest)
  }
  legacyHandleMisses.set(handle, Date.now() + LEGACY_HANDLE_MISS_TTL_MS)
}

export function legacyRootHandle(pathname: string): string | null {
  const match = /^\/([a-z0-9-]{3,40})\/?$/.exec(pathname)
  if (!match || isReservedCandidateHandle(match[1]!)) return null
  return match[1]!
}

export function legacyCampaignId(pathname: string): string | null {
  return /^\/campaigns\/([^/]+)\/?$/.exec(pathname)?.[1] ?? null
}

const knownSpaDocumentPaths = [
  /^\/$/,
  /^\/(?:login|register|onboarding|compose|capture|stories|inbox|me|campaigns|elections|contests|polls|debates)\/?$/,
  /^\/auth\/recover(?:\/confirm)?\/?$/,
  /^\/settings\/profile\/?$/,
  /^\/admin\/pages\/new\/?$/,
  /^\/discover(?:\/(?:parties|debates))?\/?$/,
  /^\/vote(?:\/polls|\/elections\/categories\/[^/]+)?\/?$/,
  /^\/(?:community-votes|results)\/?$/,
  /^\/community-votes\/(?:new|[^/]+(?:\/manage)?)\/?$/,
  /^\/posts\/[^/]+\/?$/,
  /^\/pages\/[^/]+\/?$/,
  /^\/parties\/[^/]+\/?$/,
  /^\/candidates\/[^/]+\/?$/,
  /^\/campaigns\/[^/]+\/?$/,
  /^\/debates\/(?:new|[^/]+)\/?$/,
  /^\/challenges\/[^/]+\/?$/,
  /^\/elections\/(?:new|categories\/[^/]+|president\/[^/]+|[^/]+(?:\/manage)?)\/?$/,
  /^\/inbox\/election-invitations\/?$/,
  /^\/me\/elections\/?$/,
  /^\/contests\/(?:new|inbox|invitations|mine|[^/]+(?:\/manage)?)\/?$/,
  /^\/polls\/(?:new|[^/]+(?:\/(?:take|my-response))?)\/?$/,
]

export function isKnownSpaDocumentPath(pathname: string) {
  return knownSpaDocumentPaths.some((pattern) => pattern.test(pathname))
}

export function staticVoteRedirect(pathname: string, rawUrl: string): string | null {
  if (pathname === '/contests') return '/elections'
  if (pathname === '/contests/new') {
    const source = new URL(rawUrl, 'http://local').searchParams
    const kind = source.get('kind')
    const target = ['PREFERENCE', 'RANKING', 'AWARD'].includes(kind ?? '') ? '/community-votes/new' : '/elections/new'
    const preserved = new URLSearchParams()
    if (kind) preserved.set('kind', kind)
    if (source.get('category')) preserved.set('category', source.get('category')!)
    return `${target}${preserved.size ? `?${preserved}` : ''}`
  }
  if (pathname === '/contests/inbox' || pathname === '/contests/invitations') return '/inbox/election-invitations'
  if (pathname === '/contests/mine') return '/me/elections'
  if (pathname === '/vote/polls') return '/polls'
  const category = /^\/vote\/elections\/categories\/([^/]+)\/?$/.exec(pathname)?.[1]
  return category ? `/elections/categories/${category}` : null
}

function pathnameOf(request: FastifyRequest): string {
  return (request.url ?? '/').split('?')[0] || '/'
}

function shouldSkipPath(pathname: string): boolean {
  return (
    pathname.startsWith('/docs') ||
    pathname.startsWith('/health') ||
    pathname.startsWith('/media') ||
    pathname.startsWith('/__preview') ||
    pathname.startsWith('/assets') ||
    pathname === '/favicon.ico' ||
    pathname === '/favicon.svg' ||
    pathname === '/apple-touch-icon.png' ||
    pathname === '/og-default.png'
  )
}

/**
 * Register preview meta JSON helper + onRequest HTML injection for SPA routes.
 * JSON API clients are unaffected (see shouldServeSpaHtml).
 */
export async function registerPreviewRoutes(server: FastifyInstance) {
  server.get('/__preview/meta', async (request, reply) => {
    const path =
      typeof (request.query as { path?: string }).path === 'string'
        ? (request.query as { path: string }).path
        : '/'
    const origins = getPreviewOrigins()
    const result = await resolvePreview(path, origins)
    return reply.send({ data: result.meta })
  })

  server.addHook('onRequest', async (request, reply) => {
    if (!shouldServeSpaHtml(request)) return
    const pathname = pathnameOf(request)
    if (shouldSkipPath(pathname)) return

    const origins = getPreviewOrigins()
    const viewerId = (request as FastifyRequest & { user?: { id?: string } }).user?.id
    const staticRedirect = staticVoteRedirect(pathname, request.url)
    if (staticRedirect) return reply.code(308).redirect(`${origins.webOrigin}${staticRedirect}`)

    const legacyContest = /^\/contests\/([^/]+)(\/manage)?\/?$/.exec(pathname)
    if (legacyContest) {
      try {
        const contest = await contestService.get(legacyContest[1]!, viewerId)
        const section = contest.kind === 'OFFICE_ELECTION' ? 'elections' : 'community-votes'
        return reply.code(308).redirect(`${origins.webOrigin}/${section}/${encodeURIComponent(contest.id)}${legacyContest[2] ?? ''}`)
      } catch (error: any) {
        if (error?.statusCode !== 404) throw error
      }
    }

    const canonicalContest = /^\/(elections|community-votes)\/([^/]+)(\/manage)?\/?$/.exec(pathname)
    if (canonicalContest && canonicalContest[2] !== 'new') {
      try {
        const contest = await contestService.get(canonicalContest[2]!, viewerId)
        const correctSection = contest.kind === 'OFFICE_ELECTION' ? 'elections' : 'community-votes'
        if (correctSection !== canonicalContest[1]) {
          return reply.code(308).redirect(`${origins.webOrigin}/${correctSection}/${encodeURIComponent(contest.id)}${canonicalContest[3] ?? ''}`)
        }
      } catch (error: any) {
        if (error?.statusCode !== 404) throw error
        if (canonicalContest[1] === 'elections' && !canonicalContest[3]) {
          try {
            const election = await electionService.get(canonicalContest[2]!, viewerId)
            return reply.code(308).redirect(`${origins.webOrigin}/elections/president/${encodeURIComponent(election.id)}`)
          } catch (electionError: any) {
            if (electionError?.statusCode !== 404) throw electionError
          }
        }
      }
    }

    const campaignId = legacyCampaignId(pathname)
    if (campaignId) {
      try {
        const campaign = await campaignService.get(campaignId)
        return reply.code(308).redirect(`${origins.webOrigin}/candidates/${encodeURIComponent(campaign.handle)}`)
      } catch (error: any) {
        if (error?.statusCode !== 404) throw error
        // Let the API/static not-found pipeline preserve its normal behavior.
      }
    }

    // Controlled namespace migration: redirect only a root segment that
    // resolves to a real campaign. Unknown roots return a noindex 404 and
    // reserved application words are left to their canonical routes.
    const legacyHandle = legacyRootHandle(pathname)
    if (legacyHandle) {
      if (isCachedLegacyHandleMiss(legacyHandle)) {
        const template = loadIndexHtmlTemplate()
        if (!template) return reply.status(404).send({ error: 'Not found', code: 'NOT_FOUND' })
        return reply.status(404).type('text/html; charset=utf-8').send(
          injectPreviewMetadata(template, genericUnavailablePreview(origins.webOrigin, pathname)),
        )
      }
      try {
        const campaign = await campaignService.getByHandle(legacyHandle)
        return reply.code(308).redirect(`${origins.webOrigin}/candidates/${encodeURIComponent(campaign.handle)}`)
      } catch (error: any) {
        if (error?.statusCode !== 404) throw error
        cacheLegacyHandleMiss(legacyHandle)
        const template = loadIndexHtmlTemplate()
        if (!template) return reply.status(404).send({ error: 'Not found', code: 'NOT_FOUND' })
        return reply.status(404).type('text/html; charset=utf-8').send(
          injectPreviewMetadata(template, genericUnavailablePreview(origins.webOrigin, pathname)),
        )
      }
    }

    // Only entity + home paths get route-aware injection in this milestone.
    // Other document navigations fall through (API 404 or static SPA later).
    if (!isPreviewableSpaPath(pathname)) return

    const template = loadIndexHtmlTemplate()
    if (!template) return

    try {
      const origins = getPreviewOrigins()
      const { meta } = await resolvePreview(pathname, origins)
      const html = injectPreviewMetadata(template, meta)
      return reply.type('text/html; charset=utf-8').send(html)
    } catch (err) {
      request.log.error({ err }, 'preview HTML injection failed')
      // Fall through to API handlers rather than 500 the document.
    }
  })
}

/** Optional: serve built SPA assets when a dist directory is resolvable (same-origin deploy). */
export async function registerSpaStatic(server: FastifyInstance) {
  const dist = resolveWebDistDir()
  if (!dist) return

  const fastifyStatic = (await import('@fastify/static')).default
  await server.register(fastifyStatic, {
    root: dist,
    prefix: '/',
    wildcard: false,
  })

  // Non-previewable SPA deep links (e.g. /elections) → index.html with home meta.
  server.setNotFoundHandler(async (request: FastifyRequest, reply: FastifyReply) => {
    if (!shouldServeSpaHtml(request)) {
      return reply.status(404).send({ error: 'Not found', code: 'NOT_FOUND' })
    }
    const template = loadIndexHtmlTemplate()
    if (!template) return reply.status(404).send({ error: 'Not found', code: 'NOT_FOUND' })
    const origins = getPreviewOrigins()
    const pathname = pathnameOf(request)
    if (!isKnownSpaDocumentPath(pathname)) {
      return reply.status(404).type('text/html; charset=utf-8').send(
        injectPreviewMetadata(template, genericUnavailablePreview(origins.webOrigin, pathname)),
      )
    }
    const { meta } = isPreviewableSpaPath(pathname)
      ? await resolvePreview(pathname, origins)
      : { meta: { ...homePreview(origins.webOrigin), canonicalUrl: `${origins.webOrigin}${pathname}` } }
    return reply.type('text/html; charset=utf-8').send(injectPreviewMetadata(template, meta))
  })
}
