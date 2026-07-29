import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error ?? new Error('Could not read media'))
    reader.onload = () => {
      const result = String(reader.result ?? '')
      const comma = result.indexOf(',')
      if (comma < 0) reject(new Error('Could not encode media'))
      else resolve(result.slice(comma + 1))
    }
    reader.readAsDataURL(blob)
  })
}

export function useUploadMedia() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      kind: 'IMAGE' | 'AUDIO' | 'VIDEO' | 'FILE'
      filename: string
      blob: Blob
      width?: number
      height?: number
      durationSeconds?: number
    }) => {
      const contentType = input.blob.type
      const issued = await getApiClient().POST('/media/uploads', {
        body: { kind: input.kind, filename: input.filename, contentType },
      })
      if (issued.error) throwApiError(issued.response.status, issued.error)
      const mediaId = issued.data?.data?.mediaId
      if (!mediaId) throw new Error('Upload target did not include a media ID')

      const contentBase64 = await blobToBase64(input.blob)
      const uploaded = await getApiClient().PUT('/media/{mediaId}/content', {
        params: { path: { mediaId } },
        body: { contentBase64, contentType },
      })
      if (uploaded.error) throwApiError(uploaded.response.status, uploaded.error)

      const completed = await getApiClient().POST('/media/{mediaId}/complete', {
        params: { path: { mediaId } },
        body: {
          width: input.width,
          height: input.height,
          durationSeconds: input.durationSeconds,
        },
      })
      if (completed.error) throwApiError(completed.response.status, completed.error)
      if (completed.data?.data) queryClient.setQueryData(['media', mediaId], completed.data)
      return completed.data!
    },
  })
}

export function useRemoveMedia() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (mediaId: string) => {
      const { data, error, response } = await getApiClient().DELETE('/media/{mediaId}', {
        params: { path: { mediaId } },
      })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: (_data, mediaId) => {
      queryClient.removeQueries({ queryKey: ['media', mediaId] })
      setTimeout(() => queryClient.invalidateQueries({ queryKey: ['river'] }), 1_500)
    },
  })
}
