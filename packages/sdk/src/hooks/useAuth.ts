import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getApiClient } from '../client'
import { throwApiError } from './apiError'

export function useCurrentUser() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const { data, error, response } = await getApiClient().GET('/auth/me')
      if (error) throwApiError(response.status, error)
      return data!
    },
    retry: false,
    staleTime: 60_000,
  })
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { email: string; password: string }) => {
      const { data, error, response } = await getApiClient().POST('/auth/login', { body })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
  })
}

export function useRegister() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (body: { email: string; password: string }) => {
      const { data, error, response } = await getApiClient().POST('/auth/register', { body })
      if (error) throwApiError(response.status, error)
      return data!
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['me'] })
    },
  })
}

export function useRequestAccountRecovery() {
  return useMutation({
    mutationFn: async (body: { email: string }) => {
      const { data, error, response } = await getApiClient().POST('/auth/recover', { body })
      if (error) throwApiError(response.status, error)
      return data!
    },
  })
}

export function useConfirmAccountRecovery() {
  return useMutation({
    mutationFn: async (body: { token: string; newPassword: string }) => {
      const { data, error, response } = await getApiClient().POST('/auth/recover/confirm', { body })
      if (error) throwApiError(response.status, error)
      return data!
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { error, response } = await getApiClient().POST('/auth/logout')
      if (error) throwApiError(response.status, error)
    },
    onSuccess: () => {
      queryClient.clear()
    },
  })
}
