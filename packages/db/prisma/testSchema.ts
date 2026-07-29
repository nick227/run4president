// create/drop the isolated Postgres schema the test suite runs against.
// Used both locally (once, by hand) and by CI (every run) — see
// apps/server/vitest.config.ts and .github/workflows/ci.yml. Uses
// PrismaClient directly instead of shelling out to `psql` so it works
// identically wherever `tsx` runs, without assuming a Postgres client is
// installed on the runner.
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const action = process.argv[2]
const schema = process.env.TEST_SCHEMA_NAME ?? 'test'

async function main() {
  if (action !== 'create' && action !== 'drop') {
    throw new Error(`Usage: tsx prisma/testSchema.ts <create|drop> (got "${action}")`)
  }

  const db = new PrismaClient()
  try {
    if (action === 'create') {
      await db.$executeRawUnsafe(`CREATE SCHEMA IF NOT EXISTS "${schema}"`)
      console.log(`Created schema "${schema}"`)
    } else {
      await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`)
      console.log(`Dropped schema "${schema}"`)
    }
  } finally {
    await db.$disconnect()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
