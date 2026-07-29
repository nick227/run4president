import { db } from '@project/db'
import bcrypt from 'bcryptjs'
import { randomUUID, createHmac, timingSafeEqual } from 'crypto'
import { hashToken } from '../plugins/security'

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days
const RECOVERY_TTL_MS = 60 * 60 * 1000 // 1 hour

function recoverySecret() {
  const secret = process.env.SESSION_SECRET
  if (!secret) throw new Error('SESSION_SECRET is not set')
  return secret
}

export class AuthService {
  async register(data: { email: string; password: string }) {
    const existing = await db.user.findUnique({ where: { email: data.email } })
    if (existing) throw { statusCode: 409, message: 'Email already registered' }

    const passwordHash = await bcrypt.hash(data.password, 12)
    const user = await db.user.create({
      data: { email: data.email, passwordHash },
      include: { campaign: { select: { id: true, handle: true } } },
    })
    const { rawToken } = await this._createSession(user.id)
    return { user, rawToken }
  }

  async login(data: { email: string; password: string }) {
    const user = await db.user.findUnique({
      where: { email: data.email },
      include: { campaign: { select: { id: true, handle: true } } },
    })
    if (!user || user.deletedAt) throw { statusCode: 401, message: 'Invalid credentials' }

    const valid = await bcrypt.compare(data.password, user.passwordHash)
    if (!valid) throw { statusCode: 401, message: 'Invalid credentials' }

    if (user.suspendedAt) throw { statusCode: 403, message: 'Account suspended' }

    const { rawToken } = await this._createSession(user.id)
    return { user, rawToken }
  }

  async logout(rawToken: string) {
    await db.session
      .update({ where: { tokenHash: hashToken(rawToken) }, data: { revokedAt: new Date() } })
      .catch(() => {}) // already-invalid token — logout is idempotent, not an error
  }

  async deleteAccount(userId: string) {
    // Public civic records reference User by id (votes, comments, etc.) and
    // must not be silently rewritten — soft-delete + revoke sessions, never
    // a hard row delete. See 05_DOMAIN_MODEL.md "Deletion and historical integrity".
    await db.$transaction([
      db.user.update({ where: { id: userId }, data: { deletedAt: new Date() } }),
      db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ])
  }

  async requestRecovery(email: string) {
    const user = await db.user.findUnique({ where: { email } })
    // Always succeed from the caller's perspective — do not reveal whether
    // the email exists (auth.yaml "identical either way to avoid account
    // enumeration"). Token generation/emailing is a no-op if there's no user.
    if (!user) return

    const expiresAt = Date.now() + RECOVERY_TTL_MS
    const token = this._signRecoveryToken(user.id, expiresAt)
    // TODO Phase 2.x: wire an email provider. Logged for local dev only.
    console.log(`[auth] password recovery token for ${email}: ${token}`)
  }

  async confirmRecovery(token: string, newPassword: string) {
    const { userId } = this._verifyRecoveryToken(token)
    const passwordHash = await bcrypt.hash(newPassword, 12)
    await db.$transaction([
      db.user.update({ where: { id: userId }, data: { passwordHash } }),
      // "all existing sessions revoked" — a reset must not leave old
      // sessions (possibly the attacker's, if the account was compromised)
      // valid.
      db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    ])
  }

  private async _createSession(userId: string) {
    const rawToken = randomUUID()
    const session = await db.session.create({
      data: {
        userId,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
    })
    return { session, rawToken }
  }

  private _signRecoveryToken(userId: string, expiresAt: number) {
    const payload = `${userId}:${expiresAt}`
    const signature = createHmac('sha256', recoverySecret()).update(payload).digest('hex')
    return Buffer.from(`${payload}:${signature}`).toString('base64url')
  }

  private _verifyRecoveryToken(token: string): { userId: string } {
    let decoded: string
    try {
      decoded = Buffer.from(token, 'base64url').toString('utf8')
    } catch {
      throw { statusCode: 400, message: 'Invalid or expired recovery token' }
    }
    const [userId, expiresAtStr, signature] = decoded.split(':')
    if (!userId || !expiresAtStr || !signature) {
      throw { statusCode: 400, message: 'Invalid or expired recovery token' }
    }
    const expected = createHmac('sha256', recoverySecret()).update(`${userId}:${expiresAtStr}`).digest('hex')
    const signatureBuf = Buffer.from(signature)
    const expectedBuf = Buffer.from(expected)
    if (signatureBuf.length !== expectedBuf.length || !timingSafeEqual(signatureBuf, expectedBuf)) {
      throw { statusCode: 400, message: 'Invalid or expired recovery token' }
    }
    if (Date.now() > Number(expiresAtStr)) {
      throw { statusCode: 400, message: 'Invalid or expired recovery token' }
    }
    return { userId }
  }
}
