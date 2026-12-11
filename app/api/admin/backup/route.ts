import { NextRequest, NextResponse } from 'next/server'
import { ensureDbReady, exportDatabaseBackup } from '@/lib/db'
import { applyRateLimit, requireAdmin } from '@/lib/api-helpers'

// Bosh admin uchun SQLite bazasining to'liq zaxira nusxasini yuklab berish
export async function GET(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'admin:backup', maxNormal: 5, maxBot: 1, windowMs: 60_000 })
    if (rl) return rl

    const auth = await requireAdmin(request)
    if (auth.error) return auth.error

    await ensureDbReady()
    const bytes = exportDatabaseBackup({
      id: auth.user.id,
      username: auth.user.username,
      role: 'admin',
    })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        'Content-Type': 'application/vnd.sqlite3',
        'Content-Disposition': `attachment; filename="swaply-backup-${stamp}.sqlite"`,
        'Cache-Control': 'private, no-store',
      },
    })
  } catch (error) {
    console.error('Admin backup error:', error)
    return NextResponse.json({ error: 'Zaxira nusxasini yaratib bo‘lmadi' }, { status: 500 })
  }
}
