import type { PreviewMetadata } from './types'
import { siteName } from './defaults'

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function tag(attr: string, content: string): string {
  return `<meta ${attr} content="${escapeAttr(content)}" />`
}

/** Build the block of meta tags injected into index.html <head>. */
export function renderPreviewHeadTags(meta: PreviewMetadata): string {
  const lines = [
    `<title>${escapeAttr(meta.title)}</title>`,
    tag('name="description"', meta.description),
    `<link rel="canonical" href="${escapeAttr(meta.canonicalUrl)}" />`,
    tag('property="og:site_name"', siteName()),
    tag('property="og:title"', meta.title),
    tag('property="og:description"', meta.description),
    tag('property="og:image"', meta.imageUrl),
    tag('property="og:url"', meta.canonicalUrl),
    tag('property="og:type"', meta.type),
    tag('name="twitter:card"', 'summary_large_image'),
    tag('name="twitter:title"', meta.title),
    tag('name="twitter:description"', meta.description),
    tag('name="twitter:image"', meta.imageUrl),
  ]
  if (meta.noindex) {
    lines.push(tag('name="robots"', 'noindex, nofollow'))
  }
  return lines.join('\n    ')
}

const TITLE_RE = /<title>[^<]*<\/title>/i
const DESC_RE = /<meta\s+name=["']description["'][^>]*>/i

/**
 * Inject route-aware preview tags into a cached index.html template.
 * Replaces existing title/description when present; appends OG block before </head>.
 */
export function injectPreviewMetadata(html: string, meta: PreviewMetadata): string {
  const block = renderPreviewHeadTags(meta)
  let next = html

  if (TITLE_RE.test(next)) {
    next = next.replace(TITLE_RE, '')
  }
  if (DESC_RE.test(next)) {
    next = next.replace(DESC_RE, '')
  }

  if (/<\/head>/i.test(next)) {
    return next.replace(/<\/head>/i, `    ${block}\n  </head>`)
  }
  return `${block}\n${next}`
}
