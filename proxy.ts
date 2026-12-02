import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const BLOCKED_SCANNER_UA =
  /(nikto|sqlmap|nmap|masscan|zgrab|wpscan|dirbuster|gobuster|nessus|acunetix)/i

const STATIC_ASSET_RE =
  /\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff|woff2|ttf|eot|txt|xml|webmanifest)$/i

const ADMIN_HOST = 'admin.swaply.uz'

function getNormalizedHost(request: NextRequest): string {
  const rawHost =
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    request.nextUrl.host ||
    ''
  return rawHost.split(',')[0].trim().toLowerCase().replace(/:\d+$/, '')
}

function isPassthroughPath(pathname: string): boolean {
  return (
    pathname === '/_next' ||
    pathname.startsWith('/_next/') ||
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/favicon.ico' ||
    STATIC_ASSET_RE.test(pathname)
  )
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (isPassthroughPath(pathname)) {
    return NextResponse.next()
  }

  const ua = request.headers.get('user-agent') || ''
  if (ua && BLOCKED_SCANNER_UA.test(ua)) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  const host = getNormalizedHost(request)
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')

  if (host === ADMIN_HOST) {
    if (!isAdminRoute) {
      const url = request.nextUrl.clone()
      url.pathname = pathname === '/' ? '/admin' : `/admin${pathname}`
      const response = NextResponse.rewrite(url)
      response.headers.set('X-Request-Id', crypto.randomUUID())
      return response
    }

    const response = NextResponse.next()
    response.headers.set('X-Request-Id', crypto.randomUUID())
    return response
  }

  if (isAdminRoute) {
    return new NextResponse('Not Found', { status: 404 })
  }

  const response = NextResponse.next()
  response.headers.set('X-Request-Id', crypto.randomUUID())
  return response
}

export const config = {
  matcher: [
    '/((?!_next|api|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff|woff2|ttf|eot|txt|xml|webmanifest)$).*)',
  ],
}
