import { NextRequest, NextResponse } from 'next/server'
import { applyRateLimit, authenticateRequest, sanitizeUser } from '@/lib/api-helpers'

export async function GET(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'auth:me', maxNormal: 90, maxBot: 15, windowMs: 60_000 })
    if (rl) return rl

    const auth = await authenticateRequest(request, 'Token topilmadi')
    if (auth.error) return auth.error

    return NextResponse.json({
      user: sanitizeUser(auth.user),
    })
  } catch (error) {
    console.error('Me error:', error)
    return NextResponse.json(
      { error: 'Serverda xatolik yuz berdi' },
      { status: 500 }
    )
  }
}
