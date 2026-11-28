import jwt from 'jsonwebtoken'

export const SESSION_COOKIE_NAME = 'swaply_session'
const JWT_EXPIRES_IN = '7d'
export const SESSION_MAX_AGE_SEC = 7 * 24 * 60 * 60

function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim()
  if (envSecret && envSecret.length >= 16) {
    return envSecret
  }
  if (process.env.NODE_ENV === 'production') {
    console.warn(
      '[Swaply Security] JWT_SECRET muhit o‘zgaruvchisi belgilanmagan yoki juda qisqa! Production uchun .env da kamida 32 belgili JWT_SECRET belgilang.'
    )
  }
  return 'swaply-dev-fallback-secret-change-in-env-2026'
}

export type JwtPayload = {
  userId: number
  email: string
  name: string
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN })
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, getJwtSecret()) as JwtPayload
  } catch {
    return null
  }
}
