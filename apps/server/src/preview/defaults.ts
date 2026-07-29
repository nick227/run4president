const SITE_NAME = 'Run For President'
const DEFAULT_DESCRIPTION =
  'A political social network where every member is a candidate and a voter.'

export function siteName() {
  return SITE_NAME
}

export function truncate(text: string | null | undefined, max = 200): string {
  if (!text) return ''
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (normalized.length <= max) return normalized
  return `${normalized.slice(0, max - 1).trimEnd()}…`
}

export function absoluteUrl(origin: string, pathOrUrl: string | null | undefined): string | null {
  if (!pathOrUrl) return null
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  const base = origin.replace(/\/$/, '')
  const path = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`
  return `${base}${path}`
}

export function brandFallbackImage(webOrigin: string): string {
  return absoluteUrl(webOrigin, '/og-default.png')!
}

export function homePreview(webOrigin: string): import('./types').PreviewMetadata {
  return {
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    imageUrl: brandFallbackImage(webOrigin),
    canonicalUrl: absoluteUrl(webOrigin, '/')!,
    type: 'website',
  }
}

export function genericUnavailablePreview(
  webOrigin: string,
  path: string,
): import('./types').PreviewMetadata {
  return {
    title: SITE_NAME,
    description: DEFAULT_DESCRIPTION,
    imageUrl: brandFallbackImage(webOrigin),
    canonicalUrl: absoluteUrl(webOrigin, path)!,
    type: 'website',
    noindex: true,
  }
}
