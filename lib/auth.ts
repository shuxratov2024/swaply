import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import jwt from 'jsonwebtoken'
import { DATA_DIR } from '@/lib/sql-storage'

export const SESSION_COOKIE_NAME = 'swaply_session'
const JWT_EXPIRES_IN = '7d'
export const SESSION_MAX_AGE_SEC = 7 * 24 * 60 * 60

const MIN_SECRET_LENGTH = 16
const SECRET_FILE_NAME = '.jwt-secret'

const globalForAuth = globalThis as unknown as { __swaplyJwtSecret?: string }

/**
 * Agar JWT_SECRET berilmagan bo'lsa, ochiq kodda yozilgan umumiy kalit o'rniga
 * tasodifiy kalit yaratiladi va data papkasida saqlanadi (server qayta ishga
 * tushganda ham sessiyalar saqlanib qoladi). Avvalgi qattiq kodlangan kalit bilan
 * har kim istalgan foydalanuvchi (admin ham) nomidan token yasay olardi.
 */
function loadOrCreateFallbackSecret(): string {
  const secretPath = path.join(DATA_DIR, SECRET_FILE_NAME)
  try {
    if (fs.existsSync(secretPath)) {
      const stored = fs.readFileSync(secretPath, 'utf-8').trim()
      if (stored.length >= MIN_SECRET_LENGTH) return stored
    }
    const generated = crypto.randomBytes(48).toString('hex')
    fs.mkdirSync(DATA_DIR, { recursive: true })
    fs.writeFileSync(secretPath, generated, { encoding: 'utf-8', mode: 0o600 })
    return generated
  } catch (error) {
    console.error('[Swaply Security] JWT kalitini saqlab bo‘lmadi, vaqtinchalik kalit ishlatiladi:', error)
    return crypto.randomBytes(48).toString('hex')
  }
}

export function getServerSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim()
  if (envSecret && envSecret.length >= MIN_SECRET_LENGTH) {
    return envSecret
  }
  if (!globalForAuth.__swaplyJwtSecret) {
    if (process.env.NODE_ENV === 'production') {
      console.warn(
        '[Swaply Security] JWT_SECRET belgilanmagan yoki juda qisqa. data/.jwt-secret faylidagi avtomatik kalit ishlatilmoqda. .env da kamida 32 belgili JWT_SECRET belgilang.'
      )
    }
    globalForAuth.__swaplyJwtSecret = loadOrCreateFallbackSecret()
  }
  return globalForAuth.__swaplyJwtSecret
}

export type JwtPayload = {
  userId: number
  email: string
  name: string
  iat?: number
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, getServerSecret(), { expiresIn: JWT_EXPIRES_IN })
}

export function verifyToken(token: string): JwtPayload | null {
  try {
    return jwt.verify(token, getServerSecret(), { algorithms: ['HS256'] }) as JwtPayload
  } catch {
    return null
  }
}
