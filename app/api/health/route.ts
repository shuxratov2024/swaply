import { NextResponse } from 'next/server'
import { getPlatformPublicStats } from '@/lib/db'
import { getOnlineCount } from '@/lib/chat-bus'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const stats = getPlatformPublicStats()
    return NextResponse.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptimeSec: Math.round(process.uptime()),
      onlineCount: getOnlineCount(),
      stats,
    })
  } catch {
    return NextResponse.json({ status: 'error' }, { status: 500 })
  }
}
