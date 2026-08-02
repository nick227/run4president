export const RESERVED_CANDIDATE_HANDLES = new Set([
  'admin',
  'auth',
  'campaign',
  'campaigns',
  'candidates',
  'capture',
  'community-votes',
  'compose',
  'create',
  'debates',
  'discover',
  'elections',
  'health',
  'home',
  'inbox',
  'login',
  'me',
  'messages',
  'notifications',
  'onboarding',
  'pages',
  'participation',
  'parties',
  'polls',
  'posts',
  'president',
  'profiles',
  'register',
  'results',
  'settings',
  'stories',
  'tasks',
  'vote',
  'work',
])

export function isReservedCandidateHandle(handle: string) {
  return RESERVED_CANDIDATE_HANDLES.has(handle.trim().toLowerCase())
}

export function candidateHandleBase(publicName: string, requestedHandle?: string) {
  const explicit = requestedHandle?.trim().toLowerCase()
  if (explicit && isReservedCandidateHandle(explicit)) {
    throw { statusCode: 409, message: 'That profile URL is reserved', code: 'HANDLE_RESERVED' }
  }
  const derived = explicit || slugifyCandidateHandle(publicName)
  return isReservedCandidateHandle(derived) ? `user-${derived}`.slice(0, 40) : derived
}

/** Internal URL slug from a display name. */
export function slugifyCandidateHandle(name: string): string {
  let slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  if (slug.length < 3) slug = `user-${slug}`.replace(/-+$/g, '').slice(0, 40)
  if (slug.length < 3) slug = 'user'
  return slug
}
