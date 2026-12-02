import { NextRequest, NextResponse } from 'next/server'
import { ensureDbReady, getPublicOAuthProviders } from '@/lib/db'
import { applyRateLimit } from '@/lib/api-helpers'

export async function GET(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, {
      key: 'auth:providers',
      maxNormal: 90,
      maxBot: 15,
      windowMs: 60_000,
    })
    if (rl) return rl

    await ensureDbReady()
    const providers = getPublicOAuthProviders()
    return NextResponse.json(providers, {
      headers: { 'Cache-Control': 'private, no-store' },
    })
  } catch (error) {
    console.error('Providers GET error:', error)
    return NextResponse.json(
      { google: { enabled: false }, telegram: { enabled: false, botUsername: '', botId: '' } },
      { status: 500 }
    )
  }
}
