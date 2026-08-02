import { PrismaClient } from '@prisma/client'
export type { Prisma } from '@prisma/client'

declare global {
  var __db: PrismaClient | undefined
}

export const db = global.__db ?? new PrismaClient()

if (process.env.NODE_ENV !== 'production') {
  global.__db = db
}

export {
  RIVER_CONSUMER,
  RIVER_MAX_ATTEMPTS,
  RIVER_RENDER_KIND,
  postRenderKind,
  type RiverRenderKind,
} from './riverKinds'
