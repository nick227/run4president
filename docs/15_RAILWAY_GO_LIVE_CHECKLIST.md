# Railway Go-Live Checklist

> Readiness review performed 2026-07-29 against the current `main` branch. No Railway
> project exists yet for this repo — no `railway.json`, `railway.toml`, `Dockerfile`, or
> `Procfile` was found anywhere in the tree, and Railway has never been configured for
> this codebase. This doc is both the audit findings and the checklist to work through
> before the first production deploy.

## Implementation update (2026-07-30)

Repo prep for Railway is done; topology decided as **same-origin single service**
(`server` builds and serves the SPA itself via `WEB_DIST` auto-detection — no separate
`web` service). Everything below marked `[x]` has been implemented and empirically
verified (built + booted the real production `railway.json` commands locally, not just
inspected), not just written.

**New finding, more severe than anything in the original review — found by actually
trying to run the compiled production start command, not by reading code:**

### 0. The documented production start command didn't work at all (fixed)
`apps/server`'s `start` script was `node dist/index.js`. Running it for real:
```
SyntaxError: Unexpected identifier 'global'
    at .../packages/db/src/client.ts:3
```
`@project/db`'s `package.json` `main` points at raw `.ts` source
(`./src/client.ts`), which plain `node` cannot execute — only `tsx`/bundlers can. This
was invisible until now because dev (`tsx watch`), tests (vitest/vite-node), and CI
(typecheck + vitest) all transpile on the fly; nothing in the repo had ever actually run
`pnpm --filter server build && node dist/index.js` before this pass. **This means the
literal production start command in the codebase, as of 2026-07-29, could never have
booted on Railway or anywhere else.**

Fixed by running the server via `tsx` in production too (`"start": "tsx src/index.ts"`),
matching how dev/tests/seed/the River worker CLI already run — not by adding a build
step to `packages/db` (that would need dev workflow changes to keep `dist/` fresh on
every edit). `tsx` moved from `apps/server`'s devDependencies to dependencies so it
survives any devDependency pruning at deploy time. Verified: built web, ran the literal
`railway.json` `startCommand` end-to-end, confirmed `/health` responds and a `SIGTERM`
shuts it down cleanly.

**Findings 1, 2, 3, 5 below: fixed.** Findings 4, 6, 8, 9, 10: still open, need a human
decision/action (see checklist). Finding 7 partially moot under same-origin (no
cross-origin `CORS_ORIGIN` needed at all — see its section below).

## Topology this app needs on Railway

Three Railway "things," minimum:

1. **Postgres** — Railway's managed Postgres plugin. Nothing app-specific here beyond
   getting `DATABASE_URL` wired to `packages/db` and `apps/server`.
2. **`server` service** (`apps/server`) — the Fastify API. **This process also runs the
   River worker in-process** (`RiverWorker.startPolling()` inside `apps/server/src/index.ts`)
   — there is no separate worker binary/dyno today. See "River worker" section below for
   what that implies and what a future split would look like.
3. **`web` service** (`apps/web`) — the Vite/React SPA. Two legitimate options, and the
   codebase already half-supports one of them:
   - **Same-origin, single service**: build `apps/web`, set `WEB_DIST` on the server to
     the built `apps/web/dist` path, and let `registerSpaStatic()`
     (`apps/server/src/preview/registerPreview.ts`) serve it. Simplest Railway setup (one
     service), no CORS, no cross-site cookie concerns.
   - **Two services**: deploy `web` as its own static/Vite service and `server`
     separately. Requires `CORS_ORIGIN` set to the web service's real origin and relies
     on the already-implemented `secure`/`sameSite: 'none'` cookie logic in
     `apps/server/src/handlers/auth.ts` (this part is production-ready either way).

   **Decide this before writing Railway config** — it changes which service(s) get
   created and which env vars matter. Recommend same-origin/single-service for launch
   simplicity unless there's a reason to scale web and API independently.

---

## Findings, most important first

### 1. No Railway/build config exists at all (fixed)
Added `railway.json` at the repo root for the same-origin single-service topology:
```json
{
  "build": {
    "buildCommand": "pnpm install --frozen-lockfile && pnpm --filter @project/db exec prisma generate && VITE_API_URL='' pnpm --filter web build"
  },
  "deploy": {
    "startCommand": "pnpm --filter @project/db db:migrate:deploy && pnpm --filter server start",
    "healthcheckPath": "/health"
  }
}
```
No `packages/db`/`packages/api-spec`/`packages/sdk` build step is needed —
`packages/sdk`'s generated types and `packages/api-spec`'s bundled `openapi.yaml` are
already committed to git (confirmed via `git ls-files`), and `apps/server` only imports
`@project/db` at runtime, which now runs via `tsx` (finding 0) rather than needing a
compiled `dist`. `VITE_API_URL=''` is baked directly into the buildCommand rather than
left as a Railway dashboard variable someone could forget to set — see finding 7.
Verified: ran this exact buildCommand + startCommand string (via `sh -c`) end-to-end
locally, confirmed the built SPA is served same-origin and `/health` responds.

### 2. No Node engine pin anywhere (fixed)
Added `"engines": { "node": "20.x" }` to the root `package.json` and both
`apps/server`/`apps/web` package.json files, matching CI's Node 20. Also found and fixed
a related drift risk: CI's `pnpm/action-setup@v4` had `version: 9` hardcoded while
`package.json`'s `packageManager` field pins `pnpm@10.12.1` — removed the hardcoded
version so CI (via corepack) and Railway (also via corepack, reading the same
`packageManager` field) always resolve the identical pnpm version.

### 3. No production migration path — schema is push-only (fixed)
Baselined the existing schema into a real first migration without touching any data:
generated `packages/db/prisma/schema/migrations/20260730000000_init/migration.sql` via
`prisma migrate diff --from-empty --to-schema-datamodel`, verified it produces zero
schema drift against both a fresh database and the real local dev database
(`prisma migrate diff --exit-code` → "No difference detected" both times), then marked
it applied on the real dev DB via `prisma migrate resolve --applied` (bookkeeping only —
no SQL executed, since `db push` had already brought that schema into existence).
**Note the migrations directory lives at `packages/db/prisma/schema/migrations/`, not
`prisma/migrations/`** — Prisma resolves the migrations folder as a sibling of the
configured schema path, and here the schema path is the `prisma/schema` directory
itself (multi-file schema), not `prisma/schema.prisma`. A `migration_lock.toml` file is
required in that folder or Prisma silently reports "no migration found" with no error.

Added `db:migrate:dev` / `db:migrate:deploy` scripts (root and `packages/db`).
`railway.json`'s `startCommand` runs `db:migrate:deploy` before every server start —
idempotent (only applies pending migrations), safe for a single-instance deploy.
CI's schema-push step now runs `db:migrate:deploy` too (was `db:push`), and
`scripts/bootstrap.ts` was updated to match, so the migration path is exercised on every
CI run and every fresh local setup, not just in production. **Going forward, schema
changes need `prisma migrate dev` to generate a new migration — `db push` still exists
for quick local iteration but must not be the last step before merging a schema change.**

### 4. Media is stored as `bytea` in Postgres, not object storage (accept for launch, flag for scale)
`DatabaseMediaStorage` (`apps/server/src/services/MediaStorage.ts`) intentionally stores
raw upload bytes in a `MediaObject.contentBytes` column — this is a real, documented
design choice (the class comment calls it a "storage seam for the MVP," swappable for
S3 later without touching `MediaService` or event snapshots) and it neatly sidesteps
Railway's ephemeral container filesystem (no volume needed, survives redeploys). Good
call for MVP correctness. But it means:
- **Railway Postgres plan storage caps now bound how much video/image/audio users can
  upload**, not just row count. Check the planned Postgres plan's disk limit against the
  25 MB video policy mentioned in `index.ts`'s body-limit comment × expected upload
  volume before launch, and monitor it — this will fill up faster than a normal app DB.
- `pg_dump`/backup size and restore time scale with media volume, not just user/content
  count — factor this into the backup-time expectations in item 8.
- Not a blocker for launch given the seam is designed to be swapped later, but put "swap
  to S3-compatible storage" on the near-term post-launch roadmap rather than letting it
  become a surprise.

### 5. No graceful shutdown on SIGTERM (fixed)
Added `process.on('SIGTERM', ...)` / `process.on('SIGINT', ...)` handlers in
`apps/server/src/index.ts` that call `server.close()` (running the existing `onClose`
hook, which stops the River worker and awaits its in-flight batch) before
`process.exit()`. Verified by sending a real `SIGTERM` to a running `pnpm start` process
(not the `pnpm`/`npx` wrapper PID — those don't forward signals to the actual `node`
child, worth remembering if re-testing this) and confirming the
`"SIGTERM received, shutting down"` log line appears and the process exits promptly.

### 6. In-process River worker means server restarts pause projection (accept for launch, note the limit)
Because the worker runs inside the same process as the API (`docs/14_RIVER_WORKER_PLAN.md`
documents this as the intentional V1 design — "in-process poll; stopped on Fastify
`onClose`"), every deploy of the `server` service briefly stops River projection until
the new instance boots and calls `startPolling()` again. Fine for a single-instance
launch. Two things to watch once this scales:
- **If the server service is ever scaled to >1 Railway replica, multiple `RiverWorker`
  pollers will run concurrently against the same `DomainEventDelivery` queue.** The code
  is safe against this — `processDelivery` takes a `pg_advisory_xact_lock` per aggregate
  key inside the transaction — but confirm this is understood before flipping on
  horizontal scaling, since it's easy to assume "single worker" implicitly.
- `GET /health`'s `river.oldestPendingAgeMs` is exactly the signal to alert on if a
  deploy-time gap or a stuck poison batch ever causes River lag — wire it into whatever
  uptime/monitoring gets set up (item 10).

### 7. `CORS_ORIGIN` and `PUBLIC_WEB_ORIGIN`/`PUBLIC_API_ORIGIN` are single-origin strings (mostly moot under same-origin)
With same-origin single-service chosen, the browser never makes a cross-origin request
at all, so `CORS_ORIGIN`'s exact value barely matters at runtime (it only affects the
`Access-Control-Allow-Origin` header on responses nothing cross-origin will ever read).
**`PUBLIC_WEB_ORIGIN`/`PUBLIC_API_ORIGIN` still matter** — they're used for Open Graph
absolute URLs in shared-link previews, and need to be the real production domain (both
should be the same domain under same-origin) or shared links will embed `localhost`
URLs. Also relevant regardless of topology: **`VITE_API_URL` must be set to an empty
string at build time**, not left unset — see the frontend checklist item below, this is
the one genuinely easy-to-miss config detail in this category.

### 8. No backup/restore story documented or tested
Railway's managed Postgres has automated backups on paid plans, but nothing in this repo
documents an actual restore drill, retention expectations, or what "acceptable data loss
window" means for this product (financial/legal-adjacent data like votes and moderation
actions makes this matter more than a typical side project). Not a code blocker, but
should be a checklist item before real users' data is at stake — see checklist below.

### 9. Secrets currently in tracked example files are placeholders, not real (verify, don't assume)
`.env.example`, `apps/server/.env.example`, `packages/db/.env` (this one is
gitignored per `.gitignore`'s `.env` rule — confirmed not tracked, good) all show
placeholder credentials. Before go-live: generate a **real, unique** `SESSION_SECRET`
for production (it's used as an HMAC key for the stateless account-recovery token in
`AuthService` per the Phase 2 log — a weak/shared secret there is a real account-takeover
risk, not just a config nicety) and store it only in Railway's environment variable UI,
never in a committed file.

### 10. No monitoring/alerting or log aggregation configured
`server.log` (Fastify's pino logger) writes structured JSON to stdout, which Railway
captures — that part is fine and needs no extra work. But nothing currently pages anyone
or aggregates these logs for search/retention beyond Railway's own log viewer. At
minimum before launch, decide: is Railway's built-in log view sufficient for launch-week
triage, or is a log drain (e.g. to a hosted log service) needed on day one? Same question
for uptime/error alerting on `/health`.

---

## Go-live checklist

### Repo prep — done
- [x] `railway.json` committed (build/start commands, health check path) — finding 1
- [x] Node engine pinned, CI/Railway pnpm version drift closed — finding 2
- [x] Real Prisma migration baseline committed, `migrate deploy` wired into
      `startCommand`, CI, and `bootstrap.ts` — finding 3
- [x] Production start command actually boots (`@project/db` main-is-.ts bug) — finding 0
- [x] Graceful SIGTERM shutdown — finding 5
- [x] CI now builds + boots the real production command and hits `/health` on every run,
      so this class of bug (works under `tsx`/vitest, breaks under the real deploy path)
      can't silently recur
- [x] `VITE_API_URL=''` baked into the buildCommand so same-origin relative API URLs are
      the default, not something that depends on remembering a dashboard variable

### Railway project setup — done (2026-07-30)
- [x] Project `runforpresident` created, Postgres plugin provisioned, single
      `runforpresident` service created and deployed via `railway up` — live at
      `https://runforpresident-production.up.railway.app`
- [x] `DATABASE_URL` set to `${{Postgres.DATABASE_URL}}` (resolves to the private network
      address, confirmed via `railway variable list --kv`)
- [x] `NODE_ENV`, `SESSION_SECRET` (freshly generated), `PUBLIC_WEB_ORIGIN`,
      `PUBLIC_API_ORIGIN`, `CORS_ORIGIN` all set to real values
- [x] Service connected to `nick227/run4president` on `main` for GitHub auto-deploy on
      future pushes (`railway service source connect`)
- [x] Verified live: `/health` returns `{"status":"ok",...}` with the River worker
      polling; `/parties` runs a real DB query (empty result — correct, production
      hasn't been seeded, which is intentional; see the destructive-seed-guard item
      below); `/river` correctly 401s without auth
- [ ] Confirm Postgres plan's storage limit against expected media-upload volume
      (finding 4) — separate from provisioning itself, a plan-sizing decision

### Database
- [ ] Confirm `ALLOW_DESTRUCTIVE_SEED` is **not** set in production env (the seed guard
      in `packages/db/prisma/seed/index.ts` should refuse to run against prod regardless,
      but don't rely solely on the `_dev`/`_test` suffix check — verify the production
      `DATABASE_URL`'s database name doesn't accidentally satisfy it)
- [ ] Confirm/document backup retention and do one real restore-from-backup drill before
      launch (finding 8)

### Server / API — env vars to set in Railway
- [ ] `SESSION_SECRET` — real, unique, freshly generated (finding 9), never committed
- [ ] `NODE_ENV=production` — activates the cookie `secure`/`sameSite: 'none'` logic
- [ ] `PUBLIC_WEB_ORIGIN` / `PUBLIC_API_ORIGIN` — both the real production domain
      (finding 7)
- [ ] `CORS_ORIGIN` — real production domain (low-stakes under same-origin, but harmless
      to set correctly)

### River worker
- [ ] Understand and accept the in-process-worker limitation for launch (finding 6) —
      no separate worker service needed at launch scale
- [ ] Do **not** scale the service to >1 replica without first confirming the
      advisory-lock concurrency safety in `RiverWorker.processDelivery` is understood by
      whoever flips that switch
- [ ] Add `river.oldestPendingAgeMs` (from `/health`) to whatever alerting gets set up

### Frontend
- [ ] Do one full manual browser pass against the deployed Railway environment (register
      → launch campaign → vote → poll → River) — every prior "verified" note in
      `CLAUDE.md`'s Phase 2/3 log explicitly says visual/browser verification was never
      done in the dev sandbox; this is the first real opportunity to close that gap

### Observability
- [ ] Decide whether Railway's built-in log viewer is sufficient for launch week or a
      log drain is needed (finding 10)
- [ ] Decide alerting channel for `/health` failures and River backlog growth

### Post-launch (not blockers, don't gate go-live on these)
- [ ] Swap `DatabaseMediaStorage` for S3-compatible object storage once media volume
      / Postgres disk pressure justifies it (finding 4) — the seam already exists for
      exactly this
- [ ] Consider splitting the River worker into its own Railway service (using the
      existing `scripts/river-worker.ts watch` entry point) if the in-process
      restart-gap or scaling limitation (finding 6) ever becomes a real problem
