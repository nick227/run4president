export function candidateProfilePath(handle: string) {
  return `/candidates/${encodeURIComponent(handle.toLowerCase())}`
}
