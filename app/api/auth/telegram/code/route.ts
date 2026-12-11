import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { NextRequest, NextResponse } from 'next/server'
import { ensureDbReady, findOrCreateTelegramUser, getResolvedOAuthConfig, recordUserLogin } from '@/lib/db'
import { signToken } from '@/lib/auth'
import { applyRateLimit, parseJsonBody, sanitizeUser, setSessionCookie } from '@/lib/api-helpers'
import { consumeTelegramLoginCode } from '@/lib/telegram-login'

// POST /api/auth/telegram/code  { code: "123456" }
// Telegram botdan olingan bir martalik kod bilan tizimga kirish
export async function POST(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, {
      key: 'auth:telegram:code',
      maxNormal: 10,
      maxBot: 3,
      windowMs: 60_000,
    })
    if (rl) return rl

    const parsed = await parseJsonBody<{ code?: unknown }>(request)
    if (parsed.error) return parsed.error

    await ensureDbReady()
    const { telegram } = getResolvedOAuthConfig()
    if (!telegram.enabled || !telegram.botToken) {
      return NextResponse.json({ error: 'Telegram orqali kirish hali sozlanmagan' }, { status: 503 })
    }

    const code = String(parsed.data?.code ?? '').replace(/\D/g, '')
    if (code.length !== 6) {
      return NextResponse.json({ error: 'Botdan olingan 6 xonali kodni kiriting' }, { status: 400 })
    }

    const identity = consumeTelegramLoginCode(code)
    if (!identity) {
      return NextResponse.json(
        { error: 'Kod noto‘g‘ri yoki muddati o‘tgan. Botga qayta /start yuborib, yangi kod oling' },
        { status: 401 }
      )
    }

    const fullName = [identity.firstName, identity.lastName].filter(Boolean).join(' ').trim()
    const fallbackPasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)
    const result = findOrCreateTelegramUser({
      telegramId: identity.telegramId,
      name: fullName || identity.username || `Telegram ${identity.telegramId}`,
      username: identity.username,
      fallbackPasswordHash,
    })

    if (!result.user) {
      return NextResponse.json(
        { error: result.error || 'Telegram orqali kirishda xatolik' },
        { status: result.status || 400 }
      )
    }

    recordUserLogin(result.user.id)
    const token = signToken({ userId: result.user.id, email: result.user.email, name: result.user.name })
    const res = NextResponse.json({
      message: result.created ? 'Telegram orqali muvaffaqiyatli ro‘yxatdan o‘tdingiz!' : 'Telegram orqali kirdingiz!',
      token,
      user: sanitizeUser(result.user),
    })
    return setSessionCookie(res, token, request)
  } catch (error) {
    console.error('Telegram code auth error:', error)
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}
