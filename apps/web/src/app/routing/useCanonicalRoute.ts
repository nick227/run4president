import { useEffect } from 'react'
import { routePath, type RouteId } from './routeManifest'

export function useCanonicalRoute(id: RouteId, params: Record<string, string | number> = {}, enabled = true) {
  const signature = JSON.stringify(params)
  useEffect(() => {
    if (!enabled) return
    const values = JSON.parse(signature) as Record<string, string | number>
    const href = new URL(routePath(id, values), window.location.origin).toString()
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    const created = !link
    const previousHref = link?.href
    if (!link) {
      link = document.createElement('link')
      link.rel = 'canonical'
      document.head.appendChild(link)
    }
    link.href = href
    return () => {
      if (created) link?.remove()
      else if (link && previousHref) link.href = previousHref
    }
  }, [enabled, id, signature])
}
