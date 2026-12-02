import { NextRequest, NextResponse } from 'next/server'
import {
  applyRateLimit,
  authenticateRequest,
  extractRequestToken,
  sanitizeUser,
} from '@/lib/api-helpers'

export async function GET(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'auth:me', maxNormal: 90, maxBot: 15, windowMs: 60_000 })
    if (rl) return rl

    const auth = await authenticateRequest(request, 'Token topilmadi')
    if (auth.error) return auth.error

    const token = extractRequestToken(request)
    return NextResponse.json(
      {
        user: sanitizeUser(auth.user),
        ...(token ? { token } : {}),
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    )
  } catch (error) {
    console.error('Me error:', error)
    return NextResponse.json(
      { error: 'Serverda xatolik yuz berdi' },
      { status: 500 }
    )
  }
}
