// Guards two distinct fast-json-stringify serialization traps, both
// confirmed live against this project's fastify/fast-json-stringify
// version (see CLAUDE.md for the incident writeups):
//
// 1. A schema node that is `type: object` with no declared `properties`
//    and no `additionalProperties: true` gets stripped to `{}` on the
//    wire — hit RiverItem.renderPayload and PollResults.tally.
// 2. A `$ref` with a sibling `nullable: true` (instead of `oneOf:
//    [{$ref}, {type: 'null'}]`) silently coerces a real `null` value to
//    `{}` — hit getMyPollResponse (pre-existing, never caught until the
//    getCurrentPresident endpoint hit the same shape and prompted this
//    audit) and getCurrentPresident's own first draft.
//
// This script walks the bundled spec and fails on either shape so neither
// bug class can come back silently.
import { execFileSync } from 'child_process'
import { mkdirSync, readFileSync } from 'fs'
import { createRequire } from 'module'
import { dirname, join, resolve } from 'path'
import { load } from 'js-yaml'

const root = resolve(__dirname, '..')
const specDir = resolve(root, 'packages/api-spec')
const srcPath = resolve(specDir, 'src/openapi.yaml')
const tempDir = resolve(root, 'node_modules/.cache/spec-object-schemas')
const tempPath = join(tempDir, `openapi-${Date.now()}.yaml`)
const require = createRequire(__filename)
const redocly = join(
  dirname(require.resolve('@redocly/cli/package.json', { paths: [specDir] })),
  'bin/cli.js',
)

// Bundle fresh rather than trusting the committed openapi.yaml — this must
// catch a bare `type: object` introduced in src/ even if someone forgot to
// run `pnpm spec:bundle` before committing.
mkdirSync(tempDir, { recursive: true })
execFileSync(process.execPath, [redocly, 'bundle', srcPath, '-o', tempPath], {
  cwd: specDir,
  stdio: 'pipe',
})

type SchemaNode = Record<string, unknown>

const doc = load(readFileSync(tempPath, 'utf8')) as Record<string, unknown>

const bareObjectViolations: string[] = []
const nullableRefViolations: string[] = []

// Bare-object check only makes sense within components.schemas — path
// items reference schemas by $ref rather than redefining object shapes
// inline (except for the nullable-ref pattern below, which does show up
// directly under paths).
function walkForBareObjects(node: unknown, path: string) {
  if (node === null || typeof node !== 'object') return

  if (Array.isArray(node)) {
    node.forEach((item, i) => walkForBareObjects(item, `${path}[${i}]`))
    return
  }

  const obj = node as SchemaNode

  if (obj.type === 'object') {
    const hasProperties = obj.properties && typeof obj.properties === 'object' && Object.keys(obj.properties).length > 0
    const hasAdditionalProperties = 'additionalProperties' in obj
    // allOf-wrapped $ref (+ optional nullable) is the project's intentional
    // nullable-object pattern — shape comes from the composed schema(s),
    // not from inline properties. Without this exemption the pattern can't
    // live in components.schemas (only inline under paths, where this walk
    // doesn't run).
    const hasAllOf = Array.isArray(obj.allOf) && obj.allOf.length > 0
    if (!hasProperties && !hasAdditionalProperties && !hasAllOf) {
      bareObjectViolations.push(path)
    }
  }

  for (const [key, value] of Object.entries(obj)) {
    walkForBareObjects(value, path ? `${path}.${key}` : key)
  }
}

// Nullable-ref check walks the whole document — this pattern can appear
// either in a shared component schema or inline in a path's response body.
function walkForNullableRefs(node: unknown, path: string) {
  if (node === null || typeof node !== 'object') return

  if (Array.isArray(node)) {
    node.forEach((item, i) => walkForNullableRefs(item, `${path}[${i}]`))
    return
  }

  const obj = node as SchemaNode

  if (typeof obj.$ref === 'string' && obj.nullable === true) {
    nullableRefViolations.push(path)
  }

  for (const [key, value] of Object.entries(obj)) {
    walkForNullableRefs(value, path ? `${path}.${key}` : key)
  }
}

const schemas = (doc.components as Record<string, unknown> | undefined)?.schemas
walkForBareObjects(schemas, 'components.schemas')
walkForNullableRefs(doc, '$')

if (bareObjectViolations.length > 0) {
  console.error('❌  Bare `type: object` schema(s) with no properties and no additionalProperties:')
  for (const v of bareObjectViolations) console.error(`    ${v}`)
  console.error('')
  console.error('    Fastify strips these to {} on the wire. Add `additionalProperties: true`')
  console.error('    for free-form objects, or declare `properties` for structured ones.')
}

if (nullableRefViolations.length > 0) {
  console.error('❌  `$ref` with sibling `nullable: true` (instead of `oneOf: [{$ref}, {type: \'null\'}]`):')
  for (const v of nullableRefViolations) console.error(`    ${v}`)
  console.error('')
  console.error("    fast-json-stringify silently coerces a real null to {} for this shape.")
  console.error("    Use `oneOf: [{ \$ref: '...' }, { type: 'null' }]` instead.")
}

if (bareObjectViolations.length > 0 || nullableRefViolations.length > 0) {
  process.exit(1)
}

console.log('✓  No bare object schemas or nullable-ref footguns found')
