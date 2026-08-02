export type PublicReadViewer = {
  id: string
  role?: string | null
} | null

export type PublicReadContext = {
  kind: 'collection' | 'detail'
}

/**
 * Shared behavioral contract for public-read scopes.
 *
 * Implementations must return a query-level predicate suitable for both
 * findMany and findFirst. Where the model supports unlisted records,
 * collection scopes omit them while detail scopes may admit them. Electorate
 * eligibility is intentionally separate from record visibility.
 */
export type PublicReadScopeBuilder<TWhere> = (
  viewer: PublicReadViewer,
  context: PublicReadContext,
) => TWhere
