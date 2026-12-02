import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { ensureDbReady, getResolvedOAuthConfig } from '@/lib/db'
import { applyRateLimit } from '@/lib/api-helpers'
import { getRequestOrigin, isHttpsRequest, sanitizeRedirectPath } from '@/lib/oauth'

const GOOGLE_STATE_COOKIE = 'swaply_google_oauth'

export async function GET(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, {
      key: 'auth:google:start',
      maxNormal: 30,
      maxBot: 5,
      windowMs: 60_000,
    })
    if (rl) return rl

    await ensureDbReady()
    const { google } = getResolvedOAuthConfig()
    const nextPath = sanitizeRedirectPath(request.nextUrl.searchParams.get('next'))
    const origin = getRequestOrigin(request)

    if (!google.enabled || !google.clientId || !google.clientSecret) {
      const errUrl = new URL(nextPath, origin)
      errUrl.searchParams.set('authError', 'google_not_configured')
      return NextResponse.redirect(errUrl)
    }

    const state = crypto.randomBytes(24).toString('hex')
    const redirectUri =
      (process.env.GOOGLE_REDIRECT_URI || '').trim() || `${origin}/api/auth/google/callback`

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    authUrl.searchParams.set('client_id', google.clientId)
    authUrl.searchParams.set('redirect_uri', redirectUri)
    authUrl.searchParams.set('response_type', 'code')
    authUrl.searchParams.set('scope', 'openid email profile')
    authUrl.searchParams.set('state', state)
    authUrl.searchParams.set('access_type', 'online')
    authUrl.searchParams.set('prompt', 'select_account')

    const res = NextResponse.redirect(authUrl)
    res.cookies.set(GOOGLE_STATE_COOKIE, JSON.stringify({ state, next: nextPath }), {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttpsRequest(request),
      path: '/',
      maxAge: 600,
    })
    return res
  } catch (error) {
    console.error('Google OAuth start error:', error)
    const origin = getRequestOrigin(request)
    const errUrl = new URL('/', origin)
    errUrl.searchParams.set('authError', 'google_failed')
    return NextResponse.redirect(errUrl)
  }
}
