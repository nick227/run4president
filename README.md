# Run for President

Run for President is a civic social platform where every member is both a
candidate and a voter. Members can build a campaign profile, publish content,
vote for candidates, answer polls, join parties, participate in debates, and
message one another.

## Tech stack

- React, TypeScript, Vite, and Tailwind CSS
- Fastify and TypeScript
- PostgreSQL and Prisma
- OpenAPI with a generated TypeScript SDK
- pnpm workspaces

## Prerequisites

- [Node.js 20](https://nodejs.org/)
- [pnpm 10](https://pnpm.io/)
- [PostgreSQL 16](https://www.postgresql.org/)

## Getting started

1. Clone the repository and install dependencies:

   ```bash
   git clone <repository-url>
   cd runforpresident
   pnpm install
   ```

2. Create the local environment files:

   ```bash
   cp .env.example .env
   cp .env.example packages/db/.env
   ```

3. Set `DATABASE_URL` in both files to a development database. Also set a
   local `SESSION_SECRET` in `.env`.

   ```dotenv
   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/runforpresident_dev
   SESSION_SECRET=replace-with-a-local-development-secret
   ```

4. Generate the Prisma client, apply migrations, and seed the database:

   ```bash
   pnpm --filter @project/db exec prisma generate
   pnpm db:migrate:deploy
   pnpm db:seed
   ```

5. Start the web app and API:

   ```bash
   pnpm dev
   ```

The local services are available at:

- Web app: <http://localhost:5173>
- API: <http://localhost:3001>
- API documentation: <http://localhost:3001/docs>
- Health check: <http://localhost:3001/health>

## Common commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Start all applications in development mode |
| `pnpm build` | Build all packages and applications |
| `pnpm typecheck` | Type-check the workspace |
| `pnpm lint` | Lint the workspace |
| `pnpm test` | Run the default test suites |
| `pnpm --filter server test:all` | Run API unit, contract, and integration tests |
| `pnpm db:migrate:dev` | Create and apply a development migration |
| `pnpm db:seed` | Seed the development database |
| `pnpm db:studio` | Open Prisma Studio |
| `pnpm spec:lint` | Validate the OpenAPI source |
| `pnpm sdk:generate` | Bundle the API specification and regenerate SDK types |
| `pnpm sdk:check` | Check the committed API bundle and SDK for drift |

## Repository structure

```text
apps/
  server/       Fastify API and background workers
  web/          React application
packages/
  api-spec/     OpenAPI source and generated bundle
  db/           Prisma schema, migrations, and seed data
  sdk/          Generated API types, client, and React Query hooks
docs/           Product, architecture, security, and operations documentation
scripts/        Workspace automation and consistency checks
```

## Development notes

- Edit the OpenAPI source under `packages/api-spec/src/`. Do not edit the
  generated `packages/api-spec/openapi.yaml` bundle directly.
- After an API contract change, run `pnpm sdk:generate` and commit the updated
  bundle and generated SDK types.
- Create database changes through Prisma migrations and commit the migration
  files with the schema changes.
- The River feed is read from a projection maintained by a background worker;
  it is not assembled from live joins.
- Product and architecture decisions are documented in
  [`docs/00_README.md`](docs/00_README.md).

## Contributing

Keep changes focused and include tests for new behavior. Before opening a pull
request, run:

```bash
pnpm typecheck
pnpm lint
pnpm spec:lint
pnpm sdk:check
pnpm test
pnpm build
```

Never commit secrets or populated environment files. Use the checked-in
`.env.example` files to document new configuration.
