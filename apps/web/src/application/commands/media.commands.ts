import { useRemoveMedia, useUploadMedia } from '@project/sdk'

export function useUploadMediaCommand() {
  return useUploadMedia()
}

export function useRemoveMediaCommand() {
  return useRemoveMedia()
}
