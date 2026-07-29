// Generates contract tests from openapi.yaml. Two honest categories, never
// a blind "assert 200" against fabricated data:
//
//   stub operation (exported from handlers/stubs.ts as `notImplemented`)
//     -> a real, currently-passing test asserting 501 TEMPORARILY_UNAVAILABLE.
//        This is stable, testable behavior right now.
//
//   implemented operation
//     -> the "requires auth" check (if applicable) runs for real — that's
//        routing/security wiring, already proven correct regardless of
//        fixture data. The success-path assertion is generated but left
//        `it.skip`, because this script cannot know what domain fixtures
//        (a campaign, a poll, a party membership...) the real assertion
//        needs. A developer removes .skip and fills in seed data per
//        operation — see src/__tests__/integration/ for hand-written,
//        fully-wired examples of what that looks like for the civic loop.
//
// Every generated request (stub or not) carries a schema-valid payload for
// required path/query/body fields — fastify-openapi-glue validates against
// the spec before dispatch, so an empty body would 400 before a stub ever
// gets the chance to 501.
import { load } from 'js-yaml'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { resolve } from 'path'

const specPath = resolve(__dirname, '../packages/api-spec/openapi.yaml')
const spec = load(readFileSync(specPath, 'utf-8')) as any
const outDir = resolve(__dirname, '../apps/server/src/__tests__/contract')
mkdirSync(outDir, { recursive: true })

// --- stub detection: parse handlers/stubs.ts rather than hardcoding a list,
// so this script stays correct as stubs are replaced by real modules over
// time with zero maintenance here.
const stubsPath = resolve(__dirname, '../apps/server/src/handlers/stubs.ts')
const stubIds = new Set<string>()
// These implemented reads have a valid success case without any domain
// fixtures. Keep their positive contract coverage active on regeneration.
const fixtureFreeSuccessIds = new Set(['getRiver'])
if (existsSync(stubsPath)) {
  const stubsSrc = readFileSync(stubsPath, 'utf-8')
  for (const m of stubsSrc.matchAll(/^export const (\w+) = notImplemented/gm)) {
    stubIds.add(m[1])
  }
}

// --- minimal JSON-schema example synthesizer — resolves internal $ref
// against the bundled spec (external file refs are already inlined by
// `pnpm spec:bundle`; only #/components/... refs remain).
function resolveRef(ref: string): any {
  return ref
    .replace(/^#\//, '')
    .split('/')
    .reduce((node: any, key: string) => node?.[key], spec)
}

function synthesize(schema: any, seen: Set<string> = new Set()): any {
  if (!schema) return undefined
  if (schema.$ref) {
    if (seen.has(schema.$ref)) return {}
    return synthesize(resolveRef(schema.$ref), new Set(seen).add(schema.$ref))
  }
  if (schema.allOf) {
    return Object.assign({}, ...schema.allOf.map((s: any) => synthesize(s, seen)))
  }
  if (schema.example !== undefined) return schema.example
  if (schema.default !== undefined) return schema.default
  if (schema.enum) return schema.enum[0]

  switch (schema.type) {
    case 'string':
      if (schema.format === 'email') return 'test@example.com'
      if (schema.format === 'date-time') return new Date().toISOString()
      return schema.minLength ? 'x'.repeat(schema.minLength) : 'test-value'
    case 'integer':
    case 'number':
      return schema.minimum ?? 1
    case 'boolean':
      return true
    case 'array': {
      const item = synthesize(schema.items, seen)
      return item === undefined ? [] : [item]
    }
    case 'object':
    default: {
      if (!schema.properties) return {}
      const obj: Record<string, unknown> = {}
      for (const key of schema.required ?? []) {
        obj[key] = synthesize(schema.properties[key], seen)
      }
      return obj
    }
  }
}

function fakeId() {
  return '00000000-0000-0000-0000-000000000001'
}

type OpBlock = { operationId: string; block: string }
const byTag: Record<string, OpBlock[]> = {}

for (const [path, pathItem] of Object.entries<any>(spec.paths ?? {})) {
  for (const [method, op] of Object.entries<any>(pathItem)) {
    if (!op.operationId) continue

    const tag = op.tags?.[0] ?? 'default'
    const isPublic = Array.isArray(op.security) && op.security.length === 0
    const isAdmin = Array.isArray(op.security) && op.security.some((s: any) => 'adminAuth' in s)
    const isStub = stubIds.has(op.operationId)
    const successStatus = Object.keys(op.responses ?? {}).find((s) => s.startsWith('2')) ?? '200'

    // path params -> synthesized per-parameter from its own schema, not a
    // blind fakeId() for every {placeholder}. A path param can carry real
    // constraints (getRankings's {window} is an enum of DAY/MONTH/YEAR/
    // ALL_TIME) — substituting an arbitrary string there 400s before the
    // handler is ever reached, stub or not.
    const pathParams = (op.parameters ?? []).filter((p: any) => p.in === 'path')
    let url = path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const param = pathParams.find((p: any) => p.name === name)
      const value = param ? synthesize(param.schema) : undefined
      return encodeURIComponent(String(value ?? fakeId()))
    })

    // required query params -> real query string
    const requiredQueryParams = (op.parameters ?? []).filter((p: any) => p.in === 'query' && p.required)
    if (requiredQueryParams.length > 0) {
      const qs = requiredQueryParams
        .map((p: any) => `${encodeURIComponent(p.name)}=${encodeURIComponent(String(synthesize(p.schema)))}`)
        .join('&')
      url += `?${qs}`
    }

    // request body -> synthesized payload
    const bodySchema = op.requestBody?.content?.['application/json']?.schema
    const payload = bodySchema ? synthesize(bodySchema) : undefined
    const payloadLine = payload !== undefined ? `payload: ${JSON.stringify(payload)},\n      ` : ''

    const authHeader = isAdmin ? 'asAdmin()' : isPublic ? undefined : 'asAuth(testUserId)'
    const headerLine = authHeader ? `headers: ${authHeader},\n      ` : ''

    const authTest = isPublic
      ? ''
      : `
  it('requires auth', async () => {
    const res = await app.inject({ method: '${method.toUpperCase()}', url: '${url}' })
    expect(res.statusCode).toBe(401)
  })
`

    const successBlock = isStub
      ? `
  it('responds 501 not implemented — this module has not been built yet', async () => {
    const res = await app.inject({
      method: '${method.toUpperCase()}',
      url: '${url}',
      ${headerLine}${payloadLine}
    })
    expect(res.statusCode).toBe(501)
    expect(res.json().code).toBe('TEMPORARILY_UNAVAILABLE')
  })
`
      : fixtureFreeSuccessIds.has(op.operationId)
        ? `
  it('${method.toUpperCase()} ${path}', async () => {
    const res = await app.inject({
      method: '${method.toUpperCase()}',
      url: '${url}',
      ${headerLine}${payloadLine}
    })
    expect(res.statusCode).toBe(${successStatus})
    await validateResponse('${op.operationId}', ${successStatus}, res.json())
  })
`
        : `
  // Skipped: needs real domain fixtures this generator can't infer (a
  // campaign, a poll, party membership, etc). Seed them, remove .skip,
  // and this becomes a real contract test — see src/__tests__/integration/
  // for worked examples against the implemented modules.
  it.skip('${method.toUpperCase()} ${path}', async () => {
    const res = await app.inject({
      method: '${method.toUpperCase()}',
      url: '${url}',
      ${headerLine}${payloadLine}
    })
    expect(res.statusCode).toBe(${successStatus})
    await validateResponse('${op.operationId}', ${successStatus}, res.json())
  })
`

    const block = `
describe('${op.operationId}', () => {${authTest}${successBlock}})
`
    if (!byTag[tag]) byTag[tag] = []
    byTag[tag].push({ operationId: op.operationId, block })
  }
}

for (const [tag, ops] of Object.entries(byTag)) {
  const outPath = resolve(outDir, `${tag}.contract.test.ts`)
  const header = `// Generated from openapi.yaml by scripts/generate-tests.ts — do not hand-edit
// generated blocks; re-run \`pnpm test:generate\` after spec changes (it
// regenerates this file from scratch each time, unlike the old
// append-only behavior — hand-written exceptions belong in
// src/__tests__/integration/, not here).
import { describe, it, expect } from 'vitest'
import { buildTestApp, asAuth, asAdmin, validateResponse, testUserId, testOtherUserId, testAdminUserId } from '../helpers'

const app = buildTestApp()
`
  writeFileSync(outPath, header + ops.map((o) => o.block).join(''))
  console.log(`✓ Generated ${tag}.contract.test.ts (${ops.length} operations, ${ops.filter((o) => stubIds.has(o.operationId)).length} stub / ${ops.filter((o) => !stubIds.has(o.operationId)).length} skipped)`)
}
