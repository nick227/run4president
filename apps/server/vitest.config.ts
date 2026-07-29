import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // testEnv.ts MUST run first — it points DATABASE_URL at an isolated
    // Postgres schema before setup.ts (or anything else) ever imports
    // '@project/db'. Previously tests silently reused apps/server/.env's
    // DATABASE_URL (the same database `pnpm dev` uses), so the afterEach
    // TRUNCATE below wiped real registered users/sessions out from under
    // anyone using the app in a browser at the same time a test run
    // happened. See testEnv.ts for why a same-named ".env.test" file
    // alone doesn't work.
    //
    // setup.ts's afterEach (TRUNCATE ... CASCADE) never runs without being
    // listed here — nothing imports that file directly, so its top-level
    // `afterEach(...)` registration was previously dead code. Discovered
    // because the civic-loop integration test's users leaked into the next
    // run and collided on the unique email constraint.
    setupFiles: ['./src/__tests__/helpers/testEnv.ts', './src/__tests__/helpers/setup.ts'],
    // All test files share one physical Postgres database — there's no
    // per-worker schema/transaction isolation. Vitest's default parallel
    // file execution meant one file's TRUNCATE CASCADE could wipe rows a
    // concurrently-running file's test depended on (invisible until the
    // line above actually turned the cleanup on). Serial execution trades
    // suite speed for correctness against a single shared database; the
    // real fix — per-worker test databases — is future work, not this fix.
    fileParallelism: false,
    // Cap workers at 1 as well — fileParallelism:false alone has still
    // allowed overlapping file setup in some vitest 2.x runs, and two
    // suites sharing schema=test then race on seedTestUsers/TRUNCATE.
    maxWorkers: 1,
    // fileParallelism alone wasn't sufficient: vitest's default 'threads'
    // pool runs each file in a Node worker_thread, and worker_threads each
    // have their own `global` — so packages/db/src/client.ts's
    // `global.__db` singleton doesn't actually dedupe across them. Two
    // threads briefly held two separate PrismaClient connection pools
    // against the same tables during the handoff between files, and
    // TRUNCATE (which needs ACCESS EXCLUSIVE locks) blocked until the hook
    // timeout. `forks` with a single fork keeps everything in one OS
    // process, avoiding the separate-global-per-thread problem entirely.
    pool: 'forks',
    poolOptions: { forks: { singleFork: true } },
    hookTimeout: 30000,
  },
})
