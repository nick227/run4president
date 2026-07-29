// tsx doesn't load .env automatically — needed here since this runs via
// `tsx prisma/seed.ts`, not through the Prisma CLI (which gets env loading
// from prisma.config.ts). Same fix as everywhere else this pattern shows up.
import 'dotenv/config'
import { db } from '../src/client'
import { runSeed } from './seed/index'

runSeed()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => db.$disconnect())
