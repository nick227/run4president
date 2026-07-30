import { execSync } from 'child_process'
import { existsSync, copyFileSync } from 'fs'
import { resolve } from 'path'

const root = resolve(__dirname, '..')

function run(cmd: string, label: string) {
  console.log(`\n→ ${label}`)
  execSync(cmd, { stdio: 'inherit', cwd: root })
  console.log(`✓ ${label}`)
}

// .env setup
const envPath = resolve(root, '.env')
const envExample = resolve(root, '.env.example')
if (!existsSync(envPath)) {
  copyFileSync(envExample, envPath)
  console.log('\n⚠  .env created from .env.example')
  console.log('   Edit DATABASE_URL before continuing, then re-run bootstrap.\n')
  process.exit(0)
}

console.log('🚀 Bootstrapping project...\n')

run('pnpm install', 'Install dependencies')
run('pnpm --filter @project/db exec prisma generate', 'Generate Prisma client')
run('pnpm db:migrate:deploy', 'Apply Prisma migrations')
run('pnpm sdk:generate', 'Generate SDK types from OpenAPI spec')
// pages:generate disabled — six-surface architecture (docs/04_FRONTEND_ARCHITECTURE.md)
run('pnpm test:generate', 'Generate test stubs from spec')

if (existsSync(resolve(root, 'packages/db/prisma/seed.ts'))) {
  run('pnpm db:seed', 'Seed development data')
} else {
  console.log('\n– No seed file at packages/db/prisma/seed.ts; skipping development seed')
}

console.log('\n✅  Bootstrap complete.')
console.log('   Run `pnpm dev` to start the app.')
console.log('   Web:  http://localhost:5173')
console.log('   API:  http://localhost:3001')
console.log('   Docs: http://localhost:3001/docs\n')
