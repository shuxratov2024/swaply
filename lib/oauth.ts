import crypto from 'crypto'
import type { NextRequest } from 'next/server'

export type TelegramAuthPayload = {
  id: number | string
  first_name?: string
  last_name?: string
  username?: string
  photo_url?: string
  auth_date: number | string
  hash: string
}

export function getRequestOrigin(request: NextRequest): string {
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim()
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0].trim()
  const host = forwardedHost || request.headers.get('host')?.split(',')[0].trim()
  if (host) {
    const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https')
    return `${proto}://${host}`
  }
  if (request.nextUrl?.origin && request.nextUrl.origin !== 'null') {
    return request.nextUrl.origin
  }
  return (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '')
}

export function isHttpsRequest(request?: NextRequest): boolean {
  if (!request) return process.env.NODE_ENV === 'production'
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase()
  if (forwardedProto) return forwardedProto === 'https'
  if (request.nextUrl?.protocol) return request.nextUrl.protocol === 'https:'
  return process.env.NODE_ENV === 'production'
}

export function sanitizeRedirectPath(rawNext: string | null | undefined): string {
  if (!rawNext || typeof rawNext !== 'string') return '/'
  const trimmed = rawNext.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return '/'
  }
  return trimmed
}

export function verifyTelegramAuthPayload(
  payload: Record<string, unknown>,
  botToken: string
): { valid: boolean; data?: TelegramAuthPayload; error?: string } {
  const hash = typeof payload.hash === 'string' ? payload.hash.trim().toLowerCase() : ''
  const rawId = payload.id
  const rawAuthDate = payload.auth_date

  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) {
    return { valid: false, error: 'Telegram imzosi (hash) noto‘g‘ri' }
  }

  const tgId = typeof rawId === 'number' ? String(rawId) : typeof rawId === 'string' ? rawId.trim() : ''
  if (!/^\d+$/.test(tgId)) {
    return { valid: false, error: 'Telegram foydalanuvchi ID si noto‘g‘ri' }
  }

  const authDate = Number(rawAuthDate)
  const nowSec = Math.floor(Date.now() / 1000)
  if (!Number.isFinite(authDate) || authDate > nowSec + 300 || nowSec - authDate > 3600) {
    return { valid: false, error: 'Telegram sessiyasi eskirgan. Qaytadan kiring' }
  }

  // Telegram Login Widget data_check_string spec:
  // Sorted key=value lines joined by \n for all present fields except 'hash'
  const checkEntries: string[] = []
  for (const [key, val] of Object.entries(payload)) {
    if (key === 'hash' || val === undefined || val === null || val === '') continue
    checkEntries.push(`${key}=${String(val)}`)
  }
  checkEntries.sort()
  const dataCheckString = checkEntries.join('\n')

  const secretKey = crypto.createHash('sha256').update(botToken.trim()).digest()
  const computedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex')
    .toLowerCase()

  const a = Buffer.from(computedHash, 'hex')
  const b = Buffer.from(hash, 'hex')
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, error: 'Telegram ma’lumotlari tasdiqlanmadi (noto‘g‘ri imzo)' }
  }

  return {
    valid: true,
    data: {
      id: tgId,
      first_name: typeof payload.first_name === 'string' ? payload.first_name : undefined,
      last_name: typeof payload.last_name === 'string' ? payload.last_name : undefined,
      username: typeof payload.username === 'string' ? payload.username : undefined,
      photo_url: typeof payload.photo_url === 'string' ? payload.photo_url : undefined,
      auth_date: authDate,
      hash,
    },
  }
}

const globalForTgReplay = globalThis as unknown as {
  __swaplyUsedTgHashes?: Map<string, number>
}

export function consumeTelegramAuthHash(hash: string): boolean {
  const store = (globalForTgReplay.__swaplyUsedTgHashes ??= new Map<string, number>())
  const now = Date.now()
  if (store.size > 5000) {
    for (const [k, exp] of store.entries()) {
      if (exp <= now) store.delete(k)
    }
  }
  const cleanHash = hash.trim().toLowerCase()
  const existingExp = store.get(cleanHash)
  if (existingExp && existingExp > now) {
    return false
  }
  store.set(cleanHash, now + 2 * 60 * 60 * 1000)
  return true
}
