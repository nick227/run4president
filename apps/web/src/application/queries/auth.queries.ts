import { useCurrentUser } from '@project/sdk'

export function useCurrentUserQuery() {
  return useCurrentUser()
}
