export type PreviewOgType = 'website' | 'article'

export type PreviewMetadata = {
  title: string
  description: string
  imageUrl: string
  canonicalUrl: string
  type: PreviewOgType
  /** When true, inject robots noindex and keep copy generic. */
  noindex?: boolean
}

export type PreviewResolveResult = {
  meta: PreviewMetadata
  /** HTTP status for the HTML response (200 even when noindex generic). */
  status: number
}
