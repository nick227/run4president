type CursorPayload = {
  createdAt: string
  id: string
}

export function encodeCursor(payload: CursorPayload) {
  return Buffer.from(JSON.stringify(payload)).toString('base64url')
}

export function decodeCursor(cursor?: string): CursorPayload | null {
  if (!cursor) return null

  try {
    const decoded: unknown = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'))
    if (
      !decoded ||
      typeof decoded !== 'object' ||
      typeof (decoded as CursorPayload).createdAt !== 'string' ||
      !Number.isFinite(Date.parse((decoded as CursorPayload).createdAt)) ||
      typeof (decoded as CursorPayload).id !== 'string' ||
      !(decoded as CursorPayload).id
    ) {
      throw new Error('Malformed cursor payload')
    }
    return decoded as CursorPayload
  } catch {
    throw { statusCode: 400, message: 'Invalid cursor', code: 'VALIDATION_FAILED' }
  }
}

export function normalizeLimit(limit?: number, max = 100, fallback = 20) {
  return Math.min(Math.max(Number(limit ?? fallback), 1), max)
}
