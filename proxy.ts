import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const BLOCKED_SCANNER_UA =
  /(nikto|sqlmap|nmap|masscan|zgrab|wpscan|dirbuster|gobuster|nessus|acunetix)/i

export function proxy(request: NextRequest) {
  const ua = request.headers.get('user-agent') || ''
  if (ua && BLOCKED_SCANNER_UA.test(ua)) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  const response = NextResponse.next()
  response.headers.set('X-Request-Id', crypto.randomUUID())
  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
