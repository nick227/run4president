import type { components } from '../generated/types'
import { ApiError } from '../client'

type ErrorBody = components['schemas']['ErrorResponse']

export function throwApiError(status: number, error: unknown): never {
  const body = error as Partial<ErrorBody> | undefined
  const message = typeof body?.error === 'string' ? body.error : 'Request failed'
  throw new ApiError(status, message, body?.code)
}
