import { db } from '../../src/client'
import bcrypt from 'bcryptjs'
import { createHash } from 'crypto'
import { SEED_NOW, faker } from './data'

function hashToken(rawToken: string) {
  return createHash('sha256').update(rawToken).digest('hex')
}

export type SeededUser = Awaited<ReturnType<typeof db.user.create>>

const NAMED_USERS: Array<{ email: string; role: 'ADMIN' | 'MODERATOR' | 'MEMBER'; devToken?: string }> = [
  { email: 'alice@example.com', role: 'MEMBER', devToken: 'dev-demo-token-alice' },
  { email: 'bob@example.com', role: 'MEMBER', devToken: 'dev-demo-token-bob' },
  { email: 'admin@example.com', role: 'ADMIN', devToken: 'dev-demo-token-admin' },
  { email: 'moderator@example.com', role: 'MODERATOR', devToken: 'dev-demo-token-moderator' },
]

const USER_COUNT_TOTAL = 18 // named users + generated fill

export async function seedUsers() {
  const passwordHash = await bcrypt.hash('password123', 10) // 10, not 12 — this runs per-user, keep seed fast
  const users: SeededUser[] = []

  for (const spec of NAMED_USERS) {
    const user = await db.user.create({
      data: {
        email: spec.email,
        passwordHash,
        role: spec.role,
        isVerified: true,
        createdAt: SEED_NOW,
      },
    })
    if (spec.devToken) {
      await db.session.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(spec.devToken),
          expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        },
      })
    }
    users.push(user)
  }

  const remaining = USER_COUNT_TOTAL - NAMED_USERS.length
  const usedEmails = new Set(NAMED_USERS.map((u) => u.email))
  for (let i = 0; i < remaining; i++) {
    let email = faker.internet.email().toLowerCase()
    while (usedEmails.has(email)) email = faker.internet.email().toLowerCase()
    usedEmails.add(email)

    const user = await db.user.create({
      data: {
        email,
        passwordHash,
        role: 'MEMBER',
        isVerified: faker.datatype.boolean({ probability: 0.7 }),
        createdAt: faker.date.past({ years: 1, refDate: SEED_NOW }),
      },
    })
    users.push(user)
  }

  console.log(`  ✓ ${users.length} users (${NAMED_USERS.length} named + ${remaining} generated)`)
  return users
}
