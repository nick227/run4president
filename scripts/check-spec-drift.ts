// Multi-file spec deviation (see CLAUDE.md): packages/api-spec/openapi.yaml
// is a generated bundle of packages/api-spec/src/**/*.yaml. This guards
// against someone editing src/ and forgetting to run `pnpm spec:bundle`
// before committing — check-sdk-drift.ts only catches SDK/spec drift, not
// bundle/source drift.
import { execFileSync } from 'child_process'
import { mkdirSync, readFileSync } from 'fs'
import { createRequire } from 'module'
import { dirname, join, resolve } from 'path'

const root = resolve(__dirname, '..')
const specDir = resolve(root, 'packages/api-spec')
const srcPath = resolve(specDir, 'src/openapi.yaml')
const committedPath = resolve(specDir, 'openapi.yaml')
const tempDir = resolve(root, 'node_modules/.cache/spec-drift')
const tempPath = join(tempDir, `openapi-${Date.now()}.yaml`)
const require = createRequire(__filename)
const redocly = join(
  dirname(require.resolve('@redocly/cli/package.json', { paths: [specDir] })),
  'bin/cli.js',
)

mkdirSync(tempDir, { recursive: true })

execFileSync(process.execPath, [redocly, 'bundle', srcPath, '-o', tempPath], {
  cwd: specDir,
  stdio: 'pipe',
})

const committed = readFileSync(committedPath, 'utf8').trim()
const fresh = readFileSync(tempPath, 'utf8').trim()

if (committed !== fresh) {
  console.error('❌  packages/api-spec/openapi.yaml is out of sync with src/.')
  console.error('    Run `pnpm spec:bundle` and commit the updated openapi.yaml')
  process.exit(1)
}

console.log('✓  Bundled spec matches src/')
