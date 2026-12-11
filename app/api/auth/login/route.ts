import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { ensureDbReady, findUserByEmailOrUsername, recordUserLogin } from '@/lib/db'
import { signToken } from '@/lib/auth'
import { applyRateLimit, parseJsonBody, sanitizeUser, setSessionCookie } from '@/lib/api-helpers'
import { checkAuthLockout, clearAuthFailures, recordAuthFailure } from '@/lib/rate-limit'

export async function POST(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, {
      key: 'auth:login',
      maxNormal: 15,
      maxBot: 3,
      windowMs: 60_000,
    })
    if (rl) return rl

    await ensureDbReady()

    const parsed = await parseJsonBody<{ email?: unknown; password?: unknown }>(request)
    if (parsed.error) return parsed.error

    const { email, password } = parsed.data

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return NextResponse.json(
        { error: 'Email (yoki username) va parol majburiy' },
        { status: 400 }
      )
    }

    const identifier = email.trim().toLowerCase()
    const lockout = checkAuthLockout(`login:${identifier}`)
    if (lockout.locked) {
      return NextResponse.json(
        {
          error: `Juda ko‘p noto‘g‘ri urinish. Hisob xavfsizligi uchun ${lockout.retryAfterSec} soniyadan keyin qayta urinib ko‘ring`,
        },
        { status: 429, headers: { 'Retry-After': String(lockout.retryAfterSec) } }
      )
    }

    const user = findUserByEmailOrUsername(email)

    if (!user) {
      recordAuthFailure(`login:${identifier}`)
      return NextResponse.json(
        { error: 'Email/username yoki parol noto‘g‘ri' },
        { status: 401 }
      )
    }

    const isValid = await bcrypt.compare(password, user.password)
    if (!isValid) {
      recordAuthFailure(`login:${identifier}`)
      return NextResponse.json(
        { error: 'Email/username yoki parol noto‘g‘ri' },
        { status: 401 }
      )
    }

    if (user.banned) {
      return NextResponse.json(
        {
          error: `Sizning hisobingiz bloklangan${
            user.bannedUntil
              ? ` (${new Date(user.bannedUntil).toLocaleDateString('uz-UZ', { timeZone: 'Asia/Tashkent' })} gacha)`
              : ''
          }.${user.banReason ? ` Sabab: ${user.banReason}.` : ''} Qo‘llab-quvvatlash xizmatiga murojaat qiling`,
        },
        { status: 403 }
      )
    }

    clearAuthFailures(`login:${identifier}`)

    recordUserLogin(user.id)
    const token = signToken({
      userId: user.id,
      email: user.email,
      name: user.name,
    })

    const res = NextResponse.json({
      message: 'Muvaffaqiyatli kirdingiz!',
      token,
      user: sanitizeUser(user),
    })
    return setSessionCookie(res, token, request)
  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Serverda xatolik yuz berdi' },
      { status: 500 }
    )
  }
}
