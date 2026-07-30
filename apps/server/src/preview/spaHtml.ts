import { readFileSync, existsSync } from 'fs'
import { resolve } from 'path'
import type { FastifyRequest } from 'fastify'

const CRAWLER_UA =
  /facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|pinterest|googlebot|bingbot|applebot|embedly|quora link preview|outbrain|vkshare|w3c_validator|redditbot|rogerbot|showyoubot|flipboard|tumblr|bitlybot|skypeuripreview|nuzzel|qwantify|bitrix link preview|xing-contenttabreceiver|chrome-lighthouse|vercel-screenshot/i

let cachedTemplate: { path: string; html: string; mtimeMs: number } | null = null

export function getPreviewOrigins() {
  const webOrigin = (
    process.env.PUBLIC_WEB_ORIGIN ??
    process.env.CORS_ORIGIN ??
    'http://localhost:5173'
  ).replace(/\/$/, '')
  const apiOrigin = (
    process.env.PUBLIC_API_ORIGIN ??
    process.env.API_PUBLIC_ORIGIN ??
    `http://localhost:${process.env.PORT ?? 3001}`
  ).replace(/\/$/, '')
  return { webOrigin, apiOrigin }
}

/**
 * Resolve the built SPA's dist directory (static assets + index.html).
 * WEB_DIST, if relative, is resolved against this file's own location — not
 * process.cwd() — because `pnpm --filter server ...` runs with cwd set to
 * apps/server, not the repo root, which would silently break a relative
 * WEB_DIST value otherwise. Falls back to the monorepo-default location
 * (apps/web/dist) when WEB_DIST isn't set at all.
 */
export function resolveWebDistDir(): string | null {
  if (process.env.WEB_DIST) return resolve(__dirname, '../../../..', process.env.WEB_DIST)
  const dist = resolve(__dirname, '../../../web/dist')
  return existsSync(dist) ? dist : null
}

/** Resolve the SPA index.html used as the injection template. */
export function resolveIndexHtmlPath(): string | null {
  if (process.env.WEB_INDEX) return resolve(process.env.WEB_INDEX)
  const distDir = resolveWebDistDir()
  if (distDir) {
    const indexPath = resolve(distDir, 'index.html')
    if (existsSync(indexPath)) return indexPath
  }
  // Fall back to Vite source index (dev, before any build has run).
  const src = resolve(__dirname, '../../../web/index.html')
  if (existsSync(src)) return src
  return null
}

export function loadIndexHtmlTemplate(): string | null {
  const path = resolveIndexHtmlPath()
  if (!path || !existsSync(path)) return null
  try {
    const html = readFileSync(path, 'utf-8')
    if (cachedTemplate?.path === path && cachedTemplate.html === html) return cachedTemplate.html
    cachedTemplate = { path, html, mtimeMs: 0 }
    return html
  } catch {
    return null
  }
}

/**
 * Serve injected SPA HTML for document navigations and known link-preview crawlers.
 * Never hijacks JSON API clients (fetch/XHR / Accept: application/json).
 */
export function shouldServeSpaHtml(request: FastifyRequest): boolean {
  if (request.method !== 'GET' && request.method !== 'HEAD') return false

  const mode = String(request.headers['sec-fetch-mode'] ?? '')
  const dest = String(request.headers['sec-fetch-dest'] ?? '')
  if (mode === 'navigate' || dest === 'document') return true

  const ua = String(request.headers['user-agent'] ?? '')
  if (CRAWLER_UA.test(ua)) return true

  const accept = String(request.headers.accept ?? '')
  if (accept.includes('application/json') && !accept.includes('text/html')) return false
  if (accept.includes('text/html')) return true

  return false
}
