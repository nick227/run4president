import dotenv from 'dotenv'
import { resolve } from 'path'

// Must run before anything imports '@project/db' — PrismaClient reads
// DATABASE_URL at construction time (module load, via the global.__db
// singleton), and Prisma/Vite's own auto env-loading only ever picks up a
// file literally named ".env" from cwd, never mode-specific files like
// ".env.test". Without this, tests silently share the same physical
// database as `pnpm dev`, and the shared TRUNCATE CASCADE in setup.ts
// wipes real dev/browser sessions every test run. override:true because
// apps/server/.env may already have set DATABASE_URL by the time this
// runs and we need .env.test to win.
dotenv.config({ path: resolve(__dirname, '../../../.env.test'), override: true })

// Hard safeguard: fail test *startup*, not just the eventual TRUNCATE,
// unless DATABASE_URL explicitly names the isolated test schema. Covers
// the case that actually happened during development — a stray test run
// executed before .env.test/this file existed, silently using whatever
// DATABASE_URL was already in the environment (the real dev schema).
// TEST_SCHEMA_NAME lets CI use a different name than local dev if it ever
// needs to; both currently use "test".
const EXPECTED_TEST_SCHEMA = process.env.TEST_SCHEMA_NAME ?? 'test'
const configuredSchema = (process.env.DATABASE_URL ?? '').match(/[?&]schema=([^&]+)/)?.[1]

if (configuredSchema !== EXPECTED_TEST_SCHEMA) {
  throw new Error(
    `Refusing to start tests: DATABASE_URL must target schema=${EXPECTED_TEST_SCHEMA} ` +
      `(found ${configuredSchema ? `schema=${configuredSchema}` : 'no schema param, which defaults to "public"'}). ` +
      'The test suite TRUNCATEs its schema after every test — running it against the ' +
      'wrong one previously wiped the real dev database. Check apps/server/.env.test locally, ' +
      'or the workflow env in CI.'
  )
}
