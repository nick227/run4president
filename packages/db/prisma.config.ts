import path from 'node:path'
import type { PrismaConfig } from 'prisma'
// A prisma.config.ts file takes over environment loading from the CLI's
// default ".env is loaded automatically" behavior — without this, every
// Prisma command fails with "Environment variable not found: DATABASE_URL"
// even though packages/db/.env exists.
import 'dotenv/config'

// Multi-file schema lives under prisma/schema/ (see CLAUDE.md "Deviation
// from default"), not the single prisma/schema.prisma the CLI looks for by
// default. This makes every Prisma command — db push, generate, validate,
// migrate, studio, and the VS Code extension — find it without needing a
// --schema flag threaded through every script and every dev's muscle memory.
export default {
  schema: path.join('prisma', 'schema'),
} satisfies PrismaConfig
