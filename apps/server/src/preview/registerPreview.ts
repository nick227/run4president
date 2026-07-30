import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { injectPreviewMetadata } from './injectHtml'
import { isPreviewableSpaPath, resolvePreview } from './resolvePreview'
import {
  getPreviewOrigins,
  loadIndexHtmlTemplate,
  resolveWebDistDir,
  shouldServeSpaHtml,
} from './spaHtml'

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
    const { meta } = await resolvePreview(
      isPreviewableSpaPath(pathname) ? pathname : '/',
      origins,
    )
    return reply.type('text/html; charset=utf-8').send(injectPreviewMetadata(template, meta))
  })
}
