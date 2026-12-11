export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  if (process.env.NEXT_PHASE === 'phase-production-build') return

  const { startTelegramLoginBot } = await import('./lib/telegram-login')
  const { ensureDbReady, getResolvedOAuthConfig } = await import('./lib/db')

  // Telegram bot: /start bosilganda saytga kirish uchun bir martalik kod yuboradi
  startTelegramLoginBot(async () => {
    await ensureDbReady()
    const { telegram } = getResolvedOAuthConfig()
    return telegram.enabled ? telegram.botToken : ''
  })
}
