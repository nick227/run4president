import { useMemo, useSyncExternalStore } from 'react'

export type LocalPostKind = 'TEXT' | 'IMAGE' | 'VIDEO'
export type LocalPostDestination = 'profile' | 'river'

export type LocalPost = {
  id: string
  campaignId: string
  kind: LocalPostKind
  destination: LocalPostDestination
  body: string
  /** Object URL for in-tab playback — never durable across reloads. */
  previewUrl?: string
  stockAudioId?: string
  createdAt: string
}

const STORAGE_KEY = 'rfp.local-posts'
type Listener = () => void
const listeners = new Set<Listener>()
let cache: LocalPost[] | null = null

// Blob URLs are tab-lifetime only. Keep the Blob + object URL in memory so
// River/Profile can play media after navigating away from compose — but do
// not write blob: URLs into localStorage (they 404 after reload/HMR).
const mediaByPostId = new Map<string, { blob: Blob; url: string }>()

type DurableLocalPost = Omit<LocalPost, 'previewUrl'>

function withLivePreview(post: DurableLocalPost): LocalPost {
  const media = mediaByPostId.get(post.id)
  return media ? { ...post, previewUrl: media.url } : post
}

function readAll(): LocalPost[] {
  try {
    if (cache) return cache
    const raw = localStorage.getItem(STORAGE_KEY) ?? '[]'
    const parsed = JSON.parse(raw) as Array<Partial<LocalPost>>
    const durable: DurableLocalPost[] = (Array.isArray(parsed) ? parsed : [])
      .filter((p): p is DurableLocalPost & { id: string } => Boolean(p?.id))
      .map((p) => ({
        id: p.id!,
        campaignId: p.campaignId ?? '',
        kind: (p.kind as LocalPostKind) ?? 'TEXT',
        destination: (p.destination as LocalPostDestination) ?? 'profile',
        body: p.body ?? '',
        stockAudioId: p.stockAudioId,
        createdAt: p.createdAt ?? new Date().toISOString(),
        // Drop any historically persisted blob: URLs — they are always dead
        // after a reload and are what caused net::ERR_FILE_NOT_FOUND.
      }))
    // Rewrite storage once to scrub dead blob: URLs left by older builds.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(durable))
    cache = durable.map(withLivePreview)
    return cache
  } catch {
    cache = []
    return cache
  }
}

function writeAll(posts: LocalPost[]) {
  cache = posts
  const durable: DurableLocalPost[] = posts.map(({ previewUrl: _drop, ...rest }) => rest)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(durable))
  listeners.forEach((listener) => listener())
}

export function publishLocalPost(
  input: Omit<LocalPost, 'id' | 'createdAt' | 'previewUrl'> & {
    id?: string
    previewBlob?: Blob
  },
): LocalPost {
  const id = input.id ?? crypto.randomUUID()
  let previewUrl: string | undefined

  if (input.previewBlob) {
    const existing = mediaByPostId.get(id)
    if (existing) URL.revokeObjectURL(existing.url)
    const url = URL.createObjectURL(input.previewBlob)
    mediaByPostId.set(id, { blob: input.previewBlob, url })
    previewUrl = url
  }

  const post: LocalPost = {
    id,
    campaignId: input.campaignId,
    kind: input.kind,
    destination: input.destination,
    body: input.body,
    previewUrl,
    stockAudioId: input.stockAudioId,
    createdAt: new Date().toISOString(),
  }
  writeAll([post, ...readAll()].slice(0, 80))
  return post
}

function subscribe(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useLocalPosts(filter?: {
  campaignId?: string
  destination?: LocalPostDestination
}): LocalPost[] {
  const posts = useSyncExternalStore(subscribe, readAll, () => [])
  return useMemo(() => {
    return posts.filter((post) => {
      if (filter?.campaignId && post.campaignId !== filter.campaignId) return false
      if (filter?.destination && post.destination !== filter.destination) return false
      return true
    })
  }, [posts, filter?.campaignId, filter?.destination])
}
