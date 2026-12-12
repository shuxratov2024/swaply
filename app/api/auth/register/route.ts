import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import {
  ensureDbReady,
  findUserByEmail,
  getPlatformSettings,
  isUsernameAvailable,
  createUser,
  verifyOtpChallenge,
  recordUserLogin,
} from '@/lib/db'
import { signToken } from '@/lib/auth'
import { applyRateLimit, parseJsonBody, sanitizeUser, setSessionCookie } from '@/lib/api-helpers'

export async function POST(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, {
      key: 'auth:register',
      maxNormal: 10,
      maxBot: 2,
      windowMs: 60_000,
    })
    if (rl) return rl

    const hourlyRl = applyRateLimit(request, {
      key: 'auth:register:hourly',
      maxNormal: 5,
      maxBot: 1,
      windowMs: 60 * 60_000,
    })
    if (hourlyRl) return hourlyRl

    await ensureDbReady()
    if (!getPlatformSettings().allowRegistrations) {
      return NextResponse.json(
        { error: 'Hozircha yangi ro‘yxatdan o‘tish vaqtincha yopilgan' },
        { status: 403 }
      )
    }

    const parsed = await parseJsonBody<{
      name?: unknown
      username?: unknown
      email?: unknown
      password?: unknown
      gender?: unknown
      otpCode?: unknown
      website?: unknown // honeypot anti-bot field
    }>(request)
    if (parsed.error) return parsed.error

    const { name, username, email, password, gender, otpCode, website } = parsed.data

    // Honeypot check: automated bots often populate hidden fields
    if (typeof website === 'string' && website.trim().length > 0) {
      return NextResponse.json({ error: 'So‘rov rad etildi' }, { status: 400 })
    }

    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) {
      return NextResponse.json(
        { error: 'Ism 2 dan 60 tagacha belgidan iborat bo‘lishi kerak' },
        { status: 400 }
      )
    }

    if (typeof username !== 'string' || !username.trim()) {
      return NextResponse.json(
        { error: 'Username kiriting (masalan, @azizbek)' },
        { status: 400 }
      )
    }

    const usernameCheck = isUsernameAvailable(username)
    if (!usernameCheck.available) {
      return NextResponse.json(
        { error: usernameCheck.error || 'Bu username band' },
        { status: 409 }
      )
    }

    if (typeof email !== 'string' || !email.trim() || email.trim().length > 120) {
      return NextResponse.json(
        { error: 'Email manzil majburiy' },
        { status: 400 }
      )
    }

    // Parol ixtiyoriy: email kod bilan ro'yxatdan o'tganda keyinroq "Parolni tiklash" orqali qo'yiladi
    const hasPassword = typeof password === 'string' && password.length > 0
    if (hasPassword && (password.length < 6 || password.length > 128)) {
      return NextResponse.json(
        { error: 'Parol 6 dan 128 tagacha belgidan iborat bo‘lishi kerak' },
        { status: 400 }
      )
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json(
        { error: 'Email formati noto‘g‘ri' },
        { status: 400 }
      )
    }

    const existing = findUserByEmail(email)
    if (existing) {
      return NextResponse.json(
        { error: 'Bu email allaqachon ro‘yxatdan o‘tgan' },
        { status: 409 }
      )
    }

    if (typeof otpCode !== 'string' || !/^\d{6}$/.test(otpCode.trim())) {
      return NextResponse.json(
        { error: 'Emailga yuborilgan 6 xonali tasdiqlash kodini kiriting' },
        { status: 400 }
      )
    }

    const otpCheck = verifyOtpChallenge(email, otpCode, 'register')
    if (!otpCheck.valid) {
      return NextResponse.json(
        { error: otpCheck.error || 'Tasdiqlash kodi noto‘g‘ri' },
        { status: 401 }
      )
    }

    const hashedPassword = await bcrypt.hash(
      hasPassword ? password : crypto.randomBytes(32).toString('hex'),
      10
    )

    const newUser = createUser({
      name: name.trim(),
      username: username.trim(),
      email: email.trim(),
      passwordHash: hashedPassword,
      gender: gender === 'male' || gender === 'female' ? gender : 'other',
    })

    recordUserLogin(newUser.id)
    const token = signToken({
      userId: newUser.id,
      email: newUser.email,
      name: newUser.name,
    })

    const res = NextResponse.json(
      {
        message: 'Ro‘yxatdan muvaffaqiyatli o‘tdingiz!',
        token,
        user: sanitizeUser(newUser),
      },
      { status: 201 }
    )
    return setSessionCookie(res, token, request)
  } catch (error) {
    console.error('Register error:', error)
    return NextResponse.json(
      { error: 'Serverda xatolik yuz berdi' },
      { status: 500 }
    )
  }
}
