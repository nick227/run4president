import { beforeAll, beforeEach, afterAll } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'
import cookie from '@fastify/cookie'
import openapiGlue from 'fastify-openapi-glue'
import SwaggerParser from '@apidevtools/swagger-parser'
import Ajv from 'ajv'
import addFormats from 'ajv-formats'
import { resolve } from 'path'
import { db } from '@project/db'
import * as handlers from '../../handlers'
import { seedTestUsers, testAdminUserId, testOtherUserId, testUserId } from './fixtures'

export { testAdminUserId, testOtherUserId, testUserId, seedTestUsers }
export { expectPublicReadMatrix } from './publicReadMatrix'

const specPath = resolve(__dirname, '../../../../../packages/api-spec/openapi.yaml')

let derefSpec: any
async function getSpec() {
  if (!derefSpec) derefSpec = await SwaggerParser.dereference(specPath)
  return derefSpec
}

const ajv = new Ajv({ allErrors: true, strict: false })
addFormats(ajv)

export function buildTestApp() {
  // logger: true (not the default false) — a service throwing inside a
  // test must be visible in test output, not silently swallowed. This was
  // the actual cause of "implemented routes return 500 with no clue why"
  // being hard to diagnose: the test harness had no error handler and no
  // logging, so failures surfaced only as a bare status code.
  const app: FastifyInstance = Fastify({
    logger: process.env.TEST_VERBOSE === '1',
    bodyLimit: 40 * 1024 * 1024,
  })

  beforeAll(async () => {
    await app.register(cookie, {
      secret: process.env.COOKIE_SECRET ?? 'test-cookie-secret-at-least-32-characters',
    })

    // Mirrors apps/server/src/plugins/security.ts's softAuth: security:[]
    // routes never get a securityHandler invoked by glue, so without this,
    // request.user would be undefined there even for an authenticated
    // caller. Same test-only "Bearer <userId>" convention as bearerAuth
    // below, just best-effort instead of required.
    app.addHook('onRequest', async (request: any) => {
      const id = request.headers.authorization?.replace('Bearer ', '')
      if (!id) return
      request.user = await db.user.findUnique({
        where: { id },
        include: { campaign: { select: { id: true, handle: true } } },
      }) ?? undefined
    })

    // Mirrors apps/server/src/index.ts's error handler exactly — tests must
    // see the same error shape production does, and must never mask the
    // real cause of an unexpected failure behind a generic 500.
    app.setErrorHandler((error, request, reply) => {
      if (error.validation) {
        return reply.status(400).send({ error: 'Validation failed', details: error.validation })
      }
      if ((error as any).statusCode) {
        const body: { error: string; code?: string } = { error: error.message }
        if ((error as any).code) body.code = (error as any).code
        return reply.status((error as any).statusCode).send(body)
      }
      if ((error as any).code === 'P2025') {
        return reply.status(404).send({ error: 'Not found', code: 'NOT_FOUND' })
      }
      if ((error as any).code === 'P2002') {
        return reply.status(409).send({ error: 'Already exists', code: 'CONFLICT' })
      }
      // eslint-disable-next-line no-console
      console.error(`[test error] ${request.method} ${request.url}:`, error)
      return reply.status(500).send({ error: 'Internal server error' })
    })

    await app.register(openapiGlue, {
      specification: specPath,
      service: handlers,
      securityHandlers: {
        // Test auth: accept "Bearer <userId>" directly — no session lookup or bcrypt.
        // Tests are not testing the auth transport; they're testing business logic.
        async bearerAuth(request: any) {
          const id = request.headers.authorization?.replace('Bearer ', '')
          if (!id) throw { statusCode: 401, message: 'Unauthorized' }
          request.user = await db.user.findUniqueOrThrow({
            where: { id },
            include: { campaign: { select: { id: true, handle: true } } },
          })
        },
        async adminAuth(request: any) {
          const id = request.headers.authorization?.replace('Bearer ', '')
          if (!id) throw { statusCode: 401, message: 'Unauthorized' }
          request.user = await db.user.findUniqueOrThrow({
            where: { id },
            include: { campaign: { select: { id: true, handle: true } } },
          })
          if (request.user.role !== 'ADMIN' && request.user.role !== 'MODERATOR') {
            throw { statusCode: 403, message: 'Forbidden' }
          }
        },
      },
      noAdditional: true,
    } as any)
    await app.ready()
  })

  // Seed is primarily registered in setup.ts (setupFiles). Keep a local
  // beforeEach too so suites that somehow bypass setupFiles still auth.
  beforeEach(async () => {
    await seedTestUsers()
  })

  afterAll(() => app.close())

  return app
}

export function asAuth(userId: string) {
  return { Authorization: `Bearer ${userId}` }
}

export function asAdmin() {
  return { Authorization: `Bearer ${testAdminUserId}` }
}

export async function validateResponse(operationId: string, status: number, body: unknown) {
  const spec = await getSpec()
  for (const pathItem of Object.values<any>(spec.paths ?? {})) {
    for (const op of Object.values<any>(pathItem)) {
      if (op.operationId !== operationId) continue
      const schema = op.responses?.[status]?.content?.['application/json']?.schema
      if (!schema) return
      const validate = ajv.compile(schema)
      if (!validate(body)) {
        throw new Error(
          `${operationId} ${status} response does not match spec:\n` +
          JSON.stringify(validate.errors, null, 2)
        )
      }
      return
    }
  }
}
