import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import {
  ensureDbReady,
  createOtpChallenge,
  findUserByEmail,
  getPlatformSettings,
  isUsernameAvailable,
  verifyOtpChallenge,
  recordUserLogin,
} from '@/lib/db'
import { signToken } from '@/lib/auth'
import { applyRateLimit, parseJsonBody, sanitizeUser, setSessionCookie } from '@/lib/api-helpers'
import { sendOtpEmail } from '@/lib/mailer'
import { checkRateLimit } from '@/lib/rate-limit'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, {
      key: 'auth:otp',
      maxNormal: 15,
      maxBot: 3,
      windowMs: 60_000,
    })
    if (rl) return rl

    await ensureDbReady()

    const parsed = await parseJsonBody<{
      action?: unknown
      email?: unknown
      purpose?: unknown
      code?: unknown
      password?: unknown
      username?: unknown
    }>(request)
    if (parsed.error) return parsed.error

    const { action, email, purpose, code, password, username } = parsed.data

    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return NextResponse.json({ error: 'To‘g‘ri email manzil kiriting' }, { status: 400 })
    }

    const cleanEmail = email.toLowerCase().trim()
    if (cleanEmail.endsWith('.swaply.local')) {
      return NextResponse.json(
        { error: 'Bu hisob Telegram orqali ulangan. Telegram tugmasi orqali kiring.' },
        { status: 400 }
      )
    }
    // 'auto' = email-first oqim: hisob bor bo'lsa kirish kodi, bo'lmasa ro'yxatdan o'tish kodi
    let cleanPurpose: 'login' | 'register' | 'reset' =
      purpose === 'register' ? 'register' : purpose === 'reset' ? 'reset' : 'login'
    if (purpose === 'auto' && action === 'send') {
      cleanPurpose = findUserByEmail(cleanEmail) ? 'login' : 'register'
      if (cleanPurpose === 'register' && !getPlatformSettings().allowRegistrations) {
        return NextResponse.json(
          { error: 'Hozircha yangi ro‘yxatdan o‘tish vaqtincha yopilgan' },
          { status: 403 }
        )
      }
    }

    if (action === 'send') {
      const emailLimit = checkRateLimit(`otp-send:${cleanEmail}`, 5, 120_000)
      if (!emailLimit.allowed) {
        return NextResponse.json(
          { error: `Kod qayta yuborish uchun ${emailLimit.retryAfterSec} soniya kuting` },
          { status: 429, headers: { 'Retry-After': String(emailLimit.retryAfterSec) } }
        )
      }

      if (cleanPurpose === 'login' || cleanPurpose === 'reset') {
        const user = findUserByEmail(cleanEmail)
        if (!user) {
          return NextResponse.json(
            { error: 'Ushbu email bilan hisob topilmadi. Avval ro‘yxatdan o‘ting' },
            { status: 404 }
          )
        }
        if (user.banned) {
          return NextResponse.json(
            { error: 'Hisobingiz bloklangan. Ma’muriyatga murojaat qiling' },
            { status: 403 }
          )
        }
        if (cleanPurpose === 'login' && typeof password === 'string' && password.length > 0) {
          const validPass = await bcrypt.compare(password, user.password)
          if (!validPass) {
            return NextResponse.json({ error: 'Parol noto‘g‘ri' }, { status: 401 })
          }
        }
      } else {
        const existing = findUserByEmail(cleanEmail)
        if (existing) {
          return NextResponse.json(
            { error: 'Bu email allaqachon ro‘yxatdan o‘tgan' },
            { status: 409 }
          )
        }
        if (typeof username === 'string' && username.trim()) {
          const uCheck = isUsernameAvailable(username)
          if (!uCheck.available) {
            return NextResponse.json(
              { error: uCheck.error || 'Bu username band' },
              { status: 409 }
            )
          }
        }
      }

      const otpCode = createOtpChallenge(cleanEmail, cleanPurpose)
      const mailResult = await sendOtpEmail(cleanEmail, otpCode, cleanPurpose)

      if (mailResult.configured && !mailResult.delivered) {
        return NextResponse.json(
          { error: mailResult.error || 'Email yuborishda SMTP server xatoligi yuz berdi' },
          { status: 502 }
        )
      }

      return NextResponse.json({
        success: true,
        isNewUser: cleanPurpose === 'register',
        delivered: mailResult.delivered,
        message: mailResult.delivered
          ? `${cleanEmail} manziliga 6 xonali tasdiqlash kodi yuborildi!`
          : `Tasdiqlash kodi tayyorlandi (${cleanEmail}).`,
        ...(mailResult.devMode ? { devOtp: otpCode } : {}),
      })
    }

    if (action === 'verify') {
      if (cleanPurpose !== 'login') {
        return NextResponse.json({ error: 'Noto‘g‘ri tasdiqlash turi' }, { status: 400 })
      }
      if (typeof code !== 'string') {
        return NextResponse.json({ error: '6 xonali kodni kiriting' }, { status: 400 })
      }

      const check = verifyOtpChallenge(cleanEmail, code, 'login')
      if (!check.valid) {
        return NextResponse.json({ error: check.error || 'Kod noto‘g‘ri' }, { status: 401 })
      }

      const user = findUserByEmail(cleanEmail)
      if (!user) {
        return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 })
      }
      if (user.banned) {
        return NextResponse.json({ error: 'Hisobingiz bloklangan' }, { status: 403 })
      }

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
    }

    return NextResponse.json({ error: 'Noma’lum OTP amali' }, { status: 400 })
  } catch (error) {
    console.error('OTP error:', error)
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}
