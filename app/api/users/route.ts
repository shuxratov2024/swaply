import { NextRequest, NextResponse } from 'next/server'
import { ensureDbReady, searchUsers } from '@/lib/db'
import { applyRateLimit } from '@/lib/api-helpers'

export async function GET(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'users:get', maxNormal: 60, maxBot: 8, windowMs: 60_000 })
    if (rl) return rl

    await ensureDbReady()
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('query')?.trim() || ''
    const gender = searchParams.get('gender')?.trim() || ''

    const users = searchUsers(query, gender || undefined)

    return NextResponse.json(
      { users },
      {
        headers: {
          'Cache-Control': query ? 'public, s-maxage=10, stale-while-revalidate=20' : 'public, s-maxage=20, stale-while-revalidate=40',
        },
      }
    )
  } catch (error) {
    console.error('Users GET error:', error)
    return NextResponse.json({ error: 'Foydalanuvchilarni yuklashda xatolik' }, { status: 500 })
  }
}
