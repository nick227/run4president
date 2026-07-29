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

// Base64 expands media payloads by ~33%; 40 MB safely accommodates the
// current 25 MB video policy without allowing unbounded JSON bodies.
const server = Fastify({ logger: true, bodyLimit: 40 * 1024 * 1024 })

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

  // live swagger UI at /docs in dev
  await server.register(swagger, { openapi: spec })
  await server.register(swaggerUi, { routePrefix: '/docs' })

  // global error handler — maps known shapes to HTTP responses
  server.setErrorHandler((error, _request, reply) => {
    if (error.validation) {
      return reply.status(400).send({ error: 'Validation failed', details: error.validation })
    }
    if (error.statusCode) {
      // Services throw { statusCode, message, code? } for expected
      // failures — code (if present) maps to the stable machine codes in
      // ErrorResponse.code (10_API_EVENT_AND_DATA_CONTRACTS.md "Error
      // contract"). Never leak internal risk/moderation reasoning here —
      // services must already have reduced it to one of the enum codes.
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

  // health check — not in spec, always public
  server.get('/health', async () => ({ status: 'ok' }))

  await server.listen({
    port: Number(process.env.PORT ?? 3001),
    host: '0.0.0.0',
  })

  // The no-broker MVP runs the durable River consumer in-process. A
  // separate worker process can use the same RiverWorker once deployment
  // topology requires independent scaling.
  new RiverWorker().startPolling()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
