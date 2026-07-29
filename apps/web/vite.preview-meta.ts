/**
 * Dev-only: inject route-aware preview meta into Vite's index.html so
 * localhost:5173 link previews match production Fastify injection.
 * Fetches /__preview/meta from the API (PUBLIC_API / VITE_API_URL).
 */
import type { Plugin } from 'vite'

const ENTITY =
  /^\/(campaigns|parties|polls|debates|posts)\/[^/]+\/?$|^\/$/

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function previewMetaPlugin(): Plugin {
  return {
    name: 'preview-meta',
    apply: 'serve',
    transformIndexHtml: {
      order: 'pre',
      async handler(html, ctx) {
        const path = (ctx.originalUrl ?? '/').split('?')[0] || '/'
        if (!ENTITY.test(path) && path !== '/') return html

        const api = (process.env.VITE_API_URL ?? 'http://localhost:3001').replace(/\/$/, '')
        try {
          const res = await fetch(`${api}/__preview/meta?path=${encodeURIComponent(path)}`)
          if (!res.ok) return html
          const body = (await res.json()) as {
            data?: {
              title: string
              description: string
              imageUrl: string
              canonicalUrl: string
              type: string
              noindex?: boolean
            }
          }
          const meta = body.data
          if (!meta) return html

          const block = [
            `<title>${escapeAttr(meta.title)}</title>`,
            `<meta name="description" content="${escapeAttr(meta.description)}" />`,
            `<link rel="canonical" href="${escapeAttr(meta.canonicalUrl)}" />`,
            `<meta property="og:title" content="${escapeAttr(meta.title)}" />`,
            `<meta property="og:description" content="${escapeAttr(meta.description)}" />`,
            `<meta property="og:image" content="${escapeAttr(meta.imageUrl)}" />`,
            `<meta property="og:url" content="${escapeAttr(meta.canonicalUrl)}" />`,
            `<meta property="og:type" content="${escapeAttr(meta.type)}" />`,
            `<meta name="twitter:card" content="summary_large_image" />`,
            `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`,
            `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`,
            `<meta name="twitter:image" content="${escapeAttr(meta.imageUrl)}" />`,
            meta.noindex ? `<meta name="robots" content="noindex, nofollow" />` : '',
          ]
            .filter(Boolean)
            .join('\n    ')

          let next = html.replace(/<title>[^<]*<\/title>/i, '')
          next = next.replace(/<meta\s+name=["']description["'][^>]*>/i, '')
          return next.replace(/<\/head>/i, `    ${block}\n  </head>`)
        } catch {
          return html
        }
      },
    },
  }
}
