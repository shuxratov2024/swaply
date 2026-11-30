import { NextRequest, NextResponse } from 'next/server'
import { ensureDbReady, isUsernameAvailable } from '@/lib/db'
import { verifyToken } from '@/lib/auth'
import { applyRateLimit, extractRequestToken } from '@/lib/api-helpers'

export async function GET(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'users:check-username', maxNormal: 35, maxBot: 5, windowMs: 60_000 })
    if (rl) return rl

    await ensureDbReady()
    const { searchParams } = new URL(request.url)
    const username = searchParams.get('username')

    if (!username) {
      return NextResponse.json({ available: false, error: 'Username kiritilmadi' }, { status: 400 })
    }

    let excludeUserId: number | undefined
    const token = extractRequestToken(request)
    if (token) {
      const payload = verifyToken(token)
      if (payload) {
        excludeUserId = payload.userId
      }
    }

    const result = isUsernameAvailable(username, excludeUserId)

    return NextResponse.json(result)
  } catch (error) {
    console.error('Check username error:', error)
    return NextResponse.json({ available: false, error: 'Server xatoligi' }, { status: 500 })
  }
}
