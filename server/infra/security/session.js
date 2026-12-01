import { createHmac, timingSafeEqual } from 'node:crypto'
import { isProduction } from '../../config/env.js'

export const SESSION_DAYS = 7
const DEV_SECRET = 'glitch-detective-local-dev-secret'

function secret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET
  if (isProduction()) {
    throw new Error('AUTH_SECRET is not set')
  }
  return DEV_SECRET
}

const sign = (payload) => createHmac('sha256', secret()).update(payload).digest('base64url')

// A signed, expiring session: "<payload>.<signature>". Anyone can read it; nobody can change it without the secret.
export function createToken(user, now = new Date()) {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      demo: Boolean(user.isDemo),
      exp: now.getTime() + SESSION_DAYS * 24 * 3_600_000,
    }),
  ).toString('base64url')
  return `${payload}.${sign(payload)}`
}

// Returns { id, email, isDemo } for a valid, unexpired token; null for anything else.
export function verifyToken(token, now = new Date()) {
  const [payload, signature] = typeof token === 'string' ? token.split('.') : []
  if (!payload || !signature) return null

  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (typeof data.sub !== 'string' || typeof data.exp !== 'number' || data.exp <= now.getTime()) return null
    return { id: data.sub, email: data.email ?? '', isDemo: data.demo === true }
  } catch {
    return null
  }
}

// Any other signed note the server hands out and reads back later (the arena's question tokens):
// "<payload>.<signature>" with the same secret. Anyone can read it, so it must hold no secret.
export function signData(data) {
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url')
  return `${payload}.${sign(payload)}`
}

// The data of a token made by signData, or null when it was changed or is not one.
export function readSigned(token) {
  const [payload, signature] = typeof token === 'string' ? token.split('.') : []
  if (!payload || !signature) return null
  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    return null
  }
}
