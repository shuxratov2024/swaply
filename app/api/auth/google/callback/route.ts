import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { NextRequest, NextResponse } from 'next/server'
import { ensureDbReady, findOrCreateGoogleUser, getResolvedOAuthConfig, recordUserLogin } from '@/lib/db'
import { signToken } from '@/lib/auth'
import { applyRateLimit, setSessionCookie } from '@/lib/api-helpers'
import { getRequestOrigin, isHttpsRequest, sanitizeRedirectPath } from '@/lib/oauth'

const GOOGLE_STATE_COOKIE = 'swaply_google_oauth'

function redirectWithError(origin: string, nextPath: string, code: string, request: NextRequest) {
  const url = new URL(nextPath, origin)
  url.searchParams.set('authError', code)
  const res = NextResponse.redirect(url)
  res.cookies.set(GOOGLE_STATE_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttpsRequest(request),
    path: '/',
    maxAge: 0,
  })
  return res
}

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request)
  let nextPath = '/'

  try {
    const rl = applyRateLimit(request, {
      key: 'auth:google:callback',
      maxNormal: 30,
      maxBot: 5,
      windowMs: 60_000,
    })
    if (rl) return rl

    const rawCookie = request.cookies.get(GOOGLE_STATE_COOKIE)?.value
    let savedState = ''
    if (rawCookie) {
      try {
        const parsed = JSON.parse(rawCookie) as { state?: string; next?: string }
        savedState = typeof parsed.state === 'string' ? parsed.state : ''
        nextPath = sanitizeRedirectPath(parsed.next)
      } catch {}
    }

    const oauthError = request.nextUrl.searchParams.get('error')
    if (oauthError) {
      return redirectWithError(
        origin,
        nextPath,
        oauthError === 'access_denied' ? 'google_cancelled' : 'google_failed',
        request
      )
    }

    const code = request.nextUrl.searchParams.get('code') || ''
    const state = request.nextUrl.searchParams.get('state') || ''

    if (!code || !state || !savedState) {
      return redirectWithError(origin, nextPath, 'google_invalid_state', request)
    }

    const a = Buffer.from(state)
    const b = Buffer.from(savedState)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return redirectWithError(origin, nextPath, 'google_invalid_state', request)
    }

    await ensureDbReady()
    const { google } = getResolvedOAuthConfig()
    if (!google.enabled || !google.clientId || !google.clientSecret) {
      return redirectWithError(origin, nextPath, 'google_not_configured', request)
    }

    const redirectUri =
      (process.env.GOOGLE_REDIRECT_URI || '').trim() || `${origin}/api/auth/google/callback`

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: google.clientId,
        client_secret: google.clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    })

    if (!tokenRes.ok) {
      console.error('Google token exchange failed:', await tokenRes.text())
      return redirectWithError(origin, nextPath, 'google_failed', request)
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string }
    if (!tokenData.access_token) {
      return redirectWithError(origin, nextPath, 'google_failed', request)
    }

    const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    })

    if (!userRes.ok) {
      return redirectWithError(origin, nextPath, 'google_failed', request)
    }

    const profile = (await userRes.json()) as {
      sub?: string
      email?: string
      email_verified?: boolean
      name?: string
      picture?: string
    }

    if (!profile.sub || !profile.email || profile.email_verified !== true) {
      return redirectWithError(origin, nextPath, 'google_unverified_email', request)
    }

    const fallbackPasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10)
    const result = findOrCreateGoogleUser({
      googleId: profile.sub,
      email: profile.email,
      name: profile.name || profile.email.split('@')[0] || 'Google User',
      avatar: profile.picture,
      fallbackPasswordHash,
    })

    if (!result.user) {
      const codeParam =
        result.status === 403 && result.error?.includes('bloklangan')
          ? 'banned'
          : result.status === 403
            ? 'registrations_closed'
            : 'google_failed'
      return redirectWithError(origin, nextPath, codeParam, request)
    }

    recordUserLogin(result.user.id)
    const jwtToken = signToken({
      userId: result.user.id,
      email: result.user.email,
      name: result.user.name,
    })

    const successUrl = new URL(nextPath, origin)
    successUrl.searchParams.set('authSuccess', 'google')

    const res = NextResponse.redirect(successUrl)
    res.cookies.set(GOOGLE_STATE_COOKIE, '', {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttpsRequest(request),
      path: '/',
      maxAge: 0,
    })
    return setSessionCookie(res, jwtToken, request)
  } catch (error) {
    console.error('Google OAuth callback error:', error)
    return redirectWithError(origin, nextPath, 'google_failed', request)
  }
}
