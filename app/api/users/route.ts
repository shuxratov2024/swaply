import { NextRequest, NextResponse } from 'next/server'
import { searchUsers } from '@/lib/db'
import { applyRateLimit } from '@/lib/api-helpers'

export async function GET(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'users:get', maxNormal: 60, maxBot: 8, windowMs: 60_000 })
    if (rl) return rl

    const { searchParams } = new URL(request.url)
    const query = searchParams.get('query')?.trim() || ''
    const gender = searchParams.get('gender')?.trim() || ''

    const users = searchUsers(query, gender || undefined)

    return NextResponse.json({ users })
  } catch (error) {
    console.error('Users GET error:', error)
    return NextResponse.json({ error: 'Foydalanuvchilarni yuklashda xatolik' }, { status: 500 })
  }
}
