import { db } from '@project/db'

// Three seeded users available in every test — use testOtherUserId for
// cross-user permission tests (e.g. "user A cannot delete user B's post"),
// testAdminUserId for adminAuth-gated operations (moderation, question
// editorial actions).
export const testUserId = '00000000-0000-0000-0000-000000000001'
export const testOtherUserId = '00000000-0000-0000-0000-000000000002'
export const testAdminUserId = '00000000-0000-0000-0000-000000000003'

// Upsert — idempotent under double-registered beforeEach hooks (two
// buildTestApp() modules loaded in one vitest run) and safe when a prior
// test left Restrict children that would block deleteMany.
export async function seedTestUsers() {
  const rows: Array<{ id: string; email: string; role?: 'ADMIN' }> = [
    { id: testUserId, email: 'alice@test.local' },
    { id: testOtherUserId, email: 'bob@test.local' },
    { id: testAdminUserId, email: 'admin@test.local', role: 'ADMIN' },
  ]
  for (const row of rows) {
    await db.user.upsert({
      where: { id: row.id },
      create: { id: row.id, email: row.email, passwordHash: 'x', role: row.role ?? 'MEMBER' },
      update: { email: row.email, deletedAt: null, suspendedAt: null, role: row.role ?? 'MEMBER' },
    })
  }
  const found = await db.user.count({
    where: { id: { in: [testUserId, testOtherUserId, testAdminUserId] } },
  })
  if (found !== 3) {
    const schema = await db.$queryRawUnsafe<{ current_schema: string }[]>('SELECT current_schema()')
    throw new Error(
      `seedTestUsers expected 3 fixture users, found ${found} (schema=${schema[0]?.current_schema})`,
    )
  }
}
