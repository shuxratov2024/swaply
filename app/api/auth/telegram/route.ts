import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { NextRequest, NextResponse } from 'next/server'
import { ensureDbReady, findOrCreateTelegramUser, getResolvedOAuthConfig, recordUserLogin } from '@/lib/db'
import { signToken } from '@/lib/auth'
import { applyRateLimit, parseJsonBody, sanitizeUser, setSessionCookie } from '@/lib/api-helpers'
import {
  consumeTelegramAuthHash,
  getRequestOrigin,
  sanitizeRedirectPath,
  verifyTelegramAuthPayload,
} from '@/lib/oauth'

async function processTelegramPayload(rawPayload: Record<string, unknown>) {
  await ensureDbReady()
  const { telegram } = getResolvedOAuthConfig()

  if (!telegram.enabled || !telegram.botToken) {
    return {
      error: 'Telegram orqali kirish hali sozlanmagan',
      errorCode: 'telegram_not_configured',
      status: 503,
    }
  }

  const verified = verifyTelegramAuthPayload(rawPayload, telegram.botToken)
  if (!verified.valid || !verified.data) {
    return {
      error: verified.error || 'Telegram ma’lumotlari tasdiqlanmadi',
      errorCode: 'telegram_invalid',
      status: 401,
    }
  }

  if (!consumeTelegramAuthHash(verified.data.hash)) {
    return {
      error: 'Bu Telegram tasdiqlash kodi allaqachon ishlatilgan. Qaytadan kiring',
      errorCode: 'telegram_invalid',
      status: 401,
    }
  }

  const tg = verified.data
  const fullName = [tg.first_name, tg.last_name].filter(Boolean).join(' ').trim()
  const fallbackPasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)

  const result = findOrCreateTelegramUser({
    telegramId: String(tg.id),
    name: fullName || tg.username || `Telegram ${tg.id}`,
    username: tg.username,
    avatar: tg.photo_url,
    fallbackPasswordHash,
  })

  if (!result.user) {
    return {
      error: result.error || 'Telegram orqali kirishda xatolik',
      errorCode:
        result.status === 403 && result.error?.includes('bloklangan')
          ? 'banned'
          : result.status === 403
            ? 'registrations_closed'
            : 'telegram_failed',
      status: result.status || 400,
    }
  }

  recordUserLogin(result.user.id)
  const token = signToken({
    userId: result.user.id,
    email: result.user.email,
    name: result.user.name,
  })

  return {
    user: result.user,
    token,
    created: Boolean(result.created),
  }
}

export async function POST(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, {
      key: 'auth:telegram:post',
      maxNormal: 20,
      maxBot: 5,
      windowMs: 60_000,
    })
    if (rl) return rl

    const parsed = await parseJsonBody<Record<string, unknown>>(request)
    if (parsed.error) return parsed.error

    const out = await processTelegramPayload(parsed.data)
    if ('error' in out) {
      return NextResponse.json({ error: out.error }, { status: out.status })
    }

    const res = NextResponse.json({
      message: out.created ? 'Telegram orqali muvaffaqiyatli ro‘yxatdan o‘tdingiz!' : 'Telegram orqali kirdingiz!',
      token: out.token,
      user: sanitizeUser(out.user),
    })
    return setSessionCookie(res, out.token, request)
  } catch (error) {
    console.error('Telegram POST auth error:', error)
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request)
  const nextPath = sanitizeRedirectPath(request.nextUrl.searchParams.get('next'))

  try {
    const rl = applyRateLimit(request, {
      key: 'auth:telegram:get',
      maxNormal: 20,
      maxBot: 5,
      windowMs: 60_000,
    })
    if (rl) return rl

    const payload: Record<string, unknown> = {}
    for (const key of ['id', 'first_name', 'last_name', 'username', 'photo_url', 'auth_date', 'hash']) {
      const val = request.nextUrl.searchParams.get(key)
      if (val !== null) payload[key] = val
    }

    const out = await processTelegramPayload(payload)
    if ('error' in out) {
      const errUrl = new URL(nextPath, origin)
      errUrl.searchParams.set('authError', out.errorCode || 'telegram_failed')
      return NextResponse.redirect(errUrl)
    }

    const okUrl = new URL(nextPath, origin)
    okUrl.searchParams.set('authSuccess', 'telegram')
    const res = NextResponse.redirect(okUrl)
    return setSessionCookie(res, out.token, request)
  } catch (error) {
    console.error('Telegram GET auth error:', error)
    const errUrl = new URL(nextPath, origin)
    errUrl.searchParams.set('authError', 'telegram_failed')
    return NextResponse.redirect(errUrl)
  }
}
