import { NextRequest, NextResponse } from 'next/server'
import { SESSION_COOKIE_NAME, SESSION_MAX_AGE_SEC, verifyToken } from '@/lib/auth'
import { ensureDbReady, findUserById, getPlatformSettings, isTokenRevokedForUser, type User } from '@/lib/db'
import {
  assessBotRisk,
  checkRateLimitWithBotProtection,
  getClientIp,
} from '@/lib/rate-limit'

/**
 * Apply sliding-window rate limiting + multi-signal bot protection to any API route.
 * Returns a 403/429 NextResponse when blocked, or null when allowed.
 */
export function applyRateLimit(
  request: NextRequest,
  options?: {
    key?: string
    maxNormal?: number
    maxBot?: number
    windowMs?: number
    blockBots?: boolean
    suffix?: string
  }
): NextResponse | null {
  const {
    key = 'default',
    maxNormal = 60,
    maxBot = 8,
    windowMs = 60 * 1000,
    blockBots = false,
    suffix,
  } = options || {}

  const clientIp = getClientIp(request)
  const assessment = assessBotRisk(request)
  const rateKey = suffix ? `${key}:${clientIp}:${suffix}` : `${key}:${clientIp}`

  if (blockBots && assessment.isBot) {
    return NextResponse.json(
      {
        error: 'Avtomatlashtirilgan so‘rov bloklandi. Iltimos, rasmiy brauzerdan foydalaning.',
      },
      { status: 403 }
    )
  }

  const result = checkRateLimitWithBotProtection(
    rateKey,
    maxNormal,
    maxBot,
    windowMs,
    request.headers.get('user-agent'),
    assessment
  )

  if (!result.allowed) {
    return NextResponse.json(
      {
        error: result.isMaliciousScanner
          ? 'Xavfsizlik tekshiruvi: so‘rov rad etildi'
          : `Juda ko‘p so‘rov yuborildi. ${result.retryAfterSec} soniyadan keyin qayta urinib ko‘ring`,
        retryAfter: result.retryAfterSec,
      },
      {
        status: result.isMaliciousScanner ? 403 : 429,
        headers: {
          'Retry-After': String(result.retryAfterSec),
          'X-RateLimit-Limit': String(result.limit),
          'X-RateLimit-Remaining': String(result.remaining),
          'X-RateLimit-Reset': String(Math.ceil(result.resetAt / 1000)),
        },
      }
    )
  }

  return null
}

import { isHttpsRequest } from '@/lib/oauth'

export function setSessionCookie(
  response: NextResponse,
  token: string,
  request?: NextRequest
): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(request),
    path: '/',
    maxAge: SESSION_MAX_AGE_SEC,
  })
  return response
}

export function clearSessionCookie(response: NextResponse, request?: NextRequest): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(request),
    path: '/',
    maxAge: 0,
  })
  return response
}

export function extractRequestToken(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization')
  if (authHeader?.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim()
    if (bearer) return bearer
  }
  const cookieToken = request.cookies.get(SESSION_COOKIE_NAME)?.value?.trim()
  return cookieToken || null
}

export function sanitizeUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    avatar: user.avatar,
    bio: user.bio,
    gender: user.gender,
    role: user.role || 'user',
    verified: Boolean(user.verified || user.role === 'admin' || user.role === 'supporter'),
    banned: Boolean(user.banned),
    coins: user.coins,
    phone: user.phone,
    telegram: user.telegram,
    whatsapp: user.whatsapp,
    unlockedOfferIds: user.unlockedOfferIds || [],
    favoriteOfferIds: user.favoriteOfferIds || [],
    hideExternalContacts: Boolean(user.hideExternalContacts),
    authProvider: user.authProvider || 'email',
    lastClaimDate: user.lastClaimDate,
    createdAt: user.createdAt,
  }
}

export async function parseJsonBody<T = Record<string, unknown>>(
  request: NextRequest
): Promise<{ data: T; error?: never } | { data?: never; error: NextResponse }> {
  try {
    const data = (await request.json()) as T
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return {
        error: NextResponse.json({ error: 'So‘rov ma’lumotlari noto‘g‘ri formatda' }, { status: 400 }),
      }
    }
    return { data }
  } catch {
    return {
      error: NextResponse.json({ error: 'Noto‘g‘ri JSON formati' }, { status: 400 }),
    }
  }
}

export async function authenticateRequest(
  request: NextRequest,
  unauthorizedMessage = 'Sessiya muddati tugagan yoki tizimga kirmagansiz'
): Promise<{ user: User; error?: never } | { user?: never; error: NextResponse }> {
  await ensureDbReady()
  const token = extractRequestToken(request)
  if (!token) {
    return {
      error: NextResponse.json({ error: unauthorizedMessage }, { status: 401 }),
    }
  }

  const payload = verifyToken(token)
  if (!payload) {
    return {
      error: NextResponse.json(
        { error: 'Token yaroqsiz yoki muddati tugagan. Qaytadan tizimga kiring' },
        { status: 401 }
      ),
    }
  }

  const user = findUserById(payload.userId)
  if (!user) {
    return {
      error: NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 }),
    }
  }

  if (isTokenRevokedForUser(user, payload.iat)) {
    return {
      error: NextResponse.json(
        { error: 'Sessiya administrator tomonidan yakunlangan. Qaytadan tizimga kiring' },
        { status: 401 }
      ),
    }
  }

  if (user.banned) {
    const until = user.bannedUntil ? new Date(user.bannedUntil) : null
    const untilText = until
      ? ` (${until.toLocaleDateString('uz-UZ', { timeZone: 'Asia/Tashkent' })} gacha)`
      : ''
    const reasonText = user.banReason ? ` Sabab: ${user.banReason}` : ''
    return {
      error: NextResponse.json(
        { error: `Hisobingiz bloklangan${untilText}.${reasonText} Ma’muriyat bilan bog‘laning` },
        { status: 403 }
      ),
    }
  }

  // Texnik ishlar rejimi: oddiy foydalanuvchilar ma'lumot o'zgartira olmaydi
  const method = request.method.toUpperCase()
  if (
    method !== 'GET' &&
    method !== 'HEAD' &&
    !isStaffUser(user) &&
    getPlatformSettings().maintenanceMode
  ) {
    return {
      error: NextResponse.json(
        { error: 'Platformada texnik ishlar olib borilmoqda. Birozdan so‘ng qayta urinib ko‘ring' },
        { status: 503, headers: { 'Retry-After': '600' } }
      ),
    }
  }

  return { user }
}

export function isAdminUser(user: User): boolean {
  return user.role === 'admin'
}

export function isStaffUser(user: User): boolean {
  return isAdminUser(user) || user.role === 'supporter'
}

export async function requireStaff(
  request: NextRequest
): Promise<{ user: User; error?: never } | { user?: never; error: NextResponse }> {
  const auth = await authenticateRequest(request, 'Admin paneliga kirish uchun tizimga kiring')
  if (auth.error) return auth

  if (!isStaffUser(auth.user)) {
    return {
      error: NextResponse.json(
        { error: 'Sizda boshqaruv paneliga kirish huquqi mavjud emas' },
        { status: 403 }
      ),
    }
  }

  return auth
}

export async function requireAdmin(
  request: NextRequest
): Promise<{ user: User; error?: never } | { user?: never; error: NextResponse }> {
  const auth = await authenticateRequest(request, 'Admin paneliga kirish uchun tizimga kiring')
  if (auth.error) return auth

  if (!isAdminUser(auth.user)) {
    return {
      error: NextResponse.json(
        { error: 'Sizda admin huquqlari mavjud emas' },
        { status: 403 }
      ),
    }
  }

  return auth
}
