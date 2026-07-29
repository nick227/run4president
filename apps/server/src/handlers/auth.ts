import { AuthService } from '../services/AuthService'
import { toPublicUser } from '../lib/serializers'

const authService = new AuthService()

const COOKIE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  // Production: web (Vercel) and API (Railway) are on different domains —
  // cross-site XHR requires SameSite=None with Secure=true or the browser
  // blocks the cookie. Dev: both apps run on localhost, same-site
  // regardless of port, so Lax works.
  sameSite: (process.env.NODE_ENV === 'production' ? 'none' : 'lax') as 'none' | 'lax',
  path: '/',
  maxAge: 30 * 24 * 60 * 60, // 30 days in seconds
}

function rawTokenFrom(request: any): string | undefined {
  return request.cookies?.token ?? request.headers.authorization?.replace('Bearer ', '')
}

export async function register(request: any, reply: any) {
  const { user, rawToken } = await authService.register(request.body)
  reply.setCookie('token', rawToken, COOKIE)
  return reply.status(201).send({ data: toPublicUser(user) })
}

export async function login(request: any, reply: any) {
  const { user, rawToken } = await authService.login(request.body)
  reply.setCookie('token', rawToken, COOKIE)
  return reply.send({ data: toPublicUser(user) })
}

export async function logout(request: any, reply: any) {
  const rawToken = rawTokenFrom(request)
  if (rawToken) await authService.logout(rawToken)
  reply.clearCookie('token', { path: '/' })
  return reply.send({ data: null })
}

export async function getCurrentUser(request: any, reply: any) {
  return reply.send({ data: toPublicUser(request.user) })
}

export async function deleteCurrentUser(request: any, reply: any) {
  await authService.deleteAccount(request.user.id)
  reply.clearCookie('token', { path: '/' })
  return reply.send({ data: null })
}

export async function requestAccountRecovery(request: any, reply: any) {
  await authService.requestRecovery(request.body.email)
  return reply.send({ data: null })
}

export async function confirmAccountRecovery(request: any, reply: any) {
  await authService.confirmRecovery(request.body.token, request.body.newPassword)
  return reply.send({ data: null })
}
