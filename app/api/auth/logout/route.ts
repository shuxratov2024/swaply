import { NextRequest, NextResponse } from 'next/server'
import { applyRateLimit, clearSessionCookie } from '@/lib/api-helpers'

export async function POST(request: NextRequest) {
  const rl = applyRateLimit(request, { key: 'auth:logout', maxNormal: 30, maxBot: 5, windowMs: 60_000 })
  if (rl) return rl

  const res = NextResponse.json({ success: true, message: 'Tizimdan chiqildi' })
  return clearSessionCookie(res, request)
}
