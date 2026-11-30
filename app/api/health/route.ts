import { NextResponse } from 'next/server'
import {
  ensureDbReady,
  getPlatformPublicStats,
  getPlatformSettings,
  getSystemDiagnostics,
} from '@/lib/db'
import { getOnlineCount } from '@/lib/chat-bus'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    await ensureDbReady()
    const stats = getPlatformPublicStats()
    const settings = getPlatformSettings()
    const diagnostics = getSystemDiagnostics()

    return NextResponse.json(
      {
        status: settings.maintenanceMode ? 'maintenance' : 'ok',
        timestamp: new Date().toISOString(),
        uptimeSec: diagnostics.uptimeSec,
        onlineCount: getOnlineCount(),
        stats,
        storage: {
          engine: diagnostics.storage.engine,
          ready: diagnostics.storage.ready,
        },
        cache: diagnostics.cache,
        announcement: settings.announcementEnabled ? settings.announcementText : null,
      },
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    )
  } catch {
    return NextResponse.json({ status: 'error' }, { status: 500 })
  }
}
