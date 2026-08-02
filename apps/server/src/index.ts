// Must be the first import — @project/db constructs PrismaClient (reading
// process.env.DATABASE_URL) at module load time, and tsx/node don't load
// .env files automatically the way `prisma.config.ts` now does for
// packages/db's own CLI commands. Without this, DATABASE_URL is undefined
// here even though packages/db/.env has the real value, and every DB query
// fails — surfacing as opaque 500s with no obvious cause.
import 'dotenv/config'
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import openapiGlue from 'fastify-openapi-glue'
import { load } from 'js-yaml'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import * as handlers from './handlers'
import * as security from './plugins/security'
import { RiverWorker } from './workers/RiverWorker'
import { ContestScheduler } from './workers/ContestScheduler'
import { registerPreviewRoutes, registerSpaStatic } from './preview/registerPreview'

// Base64 expands media payloads by ~33%; 40 MB loosely accommodates the
// current 25 MB video policy without allowing unbounded JSON bodies.
const server = Fastify({ logger: true, bodyLimit: 40 * 1024 * 1024 })
const riverWorker = new RiverWorker()
const contestScheduler = new ContestScheduler()

const specPath = resolve(__dirname, '../../../packages/api-spec/openapi.yaml')
const spec = load(readFileSync(specPath, 'utf-8')) as object

async function main() {
  // CORS — must be first so preflight OPTIONS requests are handled before routing
  // credentials: true required for httpOnly cookie auth across origins
  // In production set CORS_ORIGIN to the deployed frontend URL (e.g. https://yourapp.vercel.app)
  await server.register(cors, {
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
    credentials: true,
  })

  // cookies — must register before glue so request.cookies is populated
  await server.register(cookie)

  // Best-effort auth for security:[] routes — see plugins/security.ts
  // softAuth's own comment for why this can't just be bearerAuth.
  server.addHook('onRequest', security.softAuth)

  // Route-aware Open Graph / Twitter Card injection for SPA document loads
  // and link-preview crawlers. Must register before openapi-glue so the
  // onRequest hook is installed; overlapping paths (/campaigns/:id) stay
  // JSON for API clients via shouldServeSpaHtml().
  await registerPreviewRoutes(server)

  // live swagger UI at /docs in dev
  await server.register(swagger, { openapi: spec })
  await server.register(swaggerUi, { routePrefix: '/docs' })

  // global error handler — maps known shapes to HTTP responses
  server.setErrorHandler((error, _request, reply) => {
    if (error.validation) {
      return reply.status(400).send({ error: 'Validation failed', details: error.validation })
    }
    if (error.statusCode) {
      const body: { error: string; code?: string } = { error: error.message }
      if ((error as any).code) body.code = (error as any).code
      return reply.status(error.statusCode).send(body)
    }
    if ((error as any).code === 'P2025') {
      return reply.status(404).send({ error: 'Not found', code: 'NOT_FOUND' })
    }
    if ((error as any).code === 'P2002') {
      return reply.status(409).send({ error: 'Already exists', code: 'CONFLICT' })
    }
    server.log.error(error)
    return reply.status(500).send({ error: 'Internal server error' })
  })

  // spec-driven routing — operationId → handler export, security scheme → handler
  await server.register(openapiGlue, {
    specification: specPath,
    service: handlers,
    securityHandlers: security,
    noAdditional: true,
  } as any)

  // health check — not in spec; includes minimal River worker visibility
  server.get('/health', async () => {
    const river = await riverWorker.getHealth()
    return { status: 'ok', river }
  })

  // Same-origin SPA hosting (optional): WEB_DIST=/path/to/apps/web/dist
  await registerSpaStatic(server)

  server.addHook('onClose', async () => {
    await Promise.all([riverWorker.stop(), contestScheduler.stop()])
  })

  await server.listen({
    port: Number(process.env.PORT ?? 3001),
    host: '0.0.0.0',
  })

  riverWorker.startPolling()
  contestScheduler.startPolling()

  // Railway (and most platforms) send SIGTERM before killing the container
  // on every deploy/restart. Without this, Fastify never runs the onClose
  // hook above, so in-flight requests and the River worker's poll loop get
  // cut off hard instead of draining.
  const shutdown = (signal: string) => {
    server.log.info(`${signal} received, shutting down`)
    server.close().then(
      () => process.exit(0),
      (err) => {
        server.log.error(err)
        process.exit(1)
      },
    )
  }
  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
