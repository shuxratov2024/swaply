import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import {
  ensureDbReady,
  getAdminStats,
  getAdminUsersList,
  getAllReports,
  getAllTransactions,
  getAllPromoCodes,
  getAdminLogs,
  getAllSwapsForAdmin,
  getAllReviewsForAdmin,
  getCommunityMessagesForAdmin,
  getPlatformSettings,
  savePlatformSettings,
  getSystemDiagnostics,
  clearServerCacheByAdmin,
  adminBroadcastNotification,
  adminUpdateSwapStatus,
  adminDeleteOffer,
  adminDeleteReview,
  adminDeleteChatMessage,
  adminBulkDeleteOffers,
  adminBulkSetBanned,
  adminAdjustUserCoins,
  updateReportStatus,
  reviewTopUpTransaction,
  createUserByAdmin,
  updateUserRole,
  toggleUserVerified,
  toggleUserBanned,
  createPromoCode,
  togglePromoCode,
  deletePromoCode,
  getMaskedSmtpSettings,
  saveSmtpSettings,
  getMaskedOAuthSettings,
  saveOAuthSettings,
  adminSetUserBan,
  adminSetUserNote,
  adminRevokeUserSessions,
  adminSendUserNotification,
  adminBroadcastToSegment,
  resolveBroadcastAudience,
  getAdminUserDetail,
  getAdminAnalytics,
  type BroadcastSegment,
  type UserRole,
  type SwapRequest,
} from '@/lib/db'
import { applyRateLimit, isAdminUser, parseJsonBody, requireStaff } from '@/lib/api-helpers'
import { sendTestSmtpEmail } from '@/lib/mailer'

const VALID_REPORT_STATUSES = new Set(['pending', 'reviewed', 'resolved'])
const VALID_SWAP_STATUSES = new Set<SwapRequest['status']>([
  'pending',
  'accepted',
  'declined',
  'completed',
  'cancelled',
])
const VALID_ROLES = new Set<UserRole>(['admin', 'supporter', 'user'])
const VALID_SEGMENTS = new Set<BroadcastSegment>([
  'all',
  'verified',
  'unverified',
  'staff',
  'new7d',
  'noOffers',
  'inactive30d',
  'username',
])

export async function GET(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'admin:get', maxNormal: 240, maxBot: 10, windowMs: 60_000 })
    if (rl) return rl

    const staffAuth = await requireStaff(request)
    if (staffAuth.error) return staffAuth.error

    await ensureDbReady()
    const { searchParams } = new URL(request.url)
    const query = searchParams.get('query') || ''
    const view = searchParams.get('view')
    const noStore = { headers: { 'Cache-Control': 'private, no-store' } }

    if (view === 'analytics') {
      const days = Number(searchParams.get('days')) || 30
      return NextResponse.json({ analytics: getAdminAnalytics(days) }, noStore)
    }

    if (view === 'user') {
      const userId = Number(searchParams.get('userId'))
      if (!Number.isInteger(userId)) {
        return NextResponse.json({ error: 'userId kerak' }, { status: 400 })
      }
      const detail = getAdminUserDetail(userId)
      if (!detail) return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 })
      return NextResponse.json({ detail }, noStore)
    }

    if (view === 'audience') {
      const segment = searchParams.get('segment') as BroadcastSegment
      if (!VALID_SEGMENTS.has(segment)) {
        return NextResponse.json({ error: 'Noto‘g‘ri segment' }, { status: 400 })
      }
      const audience = resolveBroadcastAudience(segment, searchParams.get('username') || undefined)
      return NextResponse.json({ count: audience.length }, noStore)
    }

    const stats = getAdminStats()
    const users = getAdminUsersList(query)
    const reports = getAllReports()
    const transactions = getAllTransactions()
    const promoCodes = getAllPromoCodes()
    const logs = getAdminLogs()
    const swaps = getAllSwapsForAdmin()
    const reviews = getAllReviewsForAdmin()
    const communityMessages = getCommunityMessagesForAdmin()
    const platformSettings = getPlatformSettings()
    const diagnostics = getSystemDiagnostics()
    const smtp = isAdminUser(staffAuth.user) ? getMaskedSmtpSettings() : undefined
    const oauth = isAdminUser(staffAuth.user) ? getMaskedOAuthSettings() : undefined

    return NextResponse.json(
      {
        currentRole: isAdminUser(staffAuth.user) ? 'admin' : 'supporter',
        stats,
        users,
        reports,
        transactions,
        promoCodes,
        logs,
        swaps,
        reviews,
        communityMessages,
        platformSettings,
        diagnostics,
        ...(smtp ? { smtp } : {}),
        ...(oauth ? { oauth } : {}),
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    )
  } catch (error) {
    console.error('Admin GET error:', error)
    return NextResponse.json({ error: 'Admin ma’lumotlarini yuklashda xatolik' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'admin:post', maxNormal: 90, maxBot: 5, windowMs: 60_000 })
    if (rl) return rl

    const staffAuth = await requireStaff(request)
    if (staffAuth.error) return staffAuth.error

    await ensureDbReady()

    const actor = {
      id: staffAuth.user.id,
      username: staffAuth.user.username,
      role: (isAdminUser(staffAuth.user) ? 'admin' : 'supporter') as UserRole,
    }
    const actorIsAdmin = isAdminUser(staffAuth.user)

    const parsed = await parseJsonBody<Record<string, unknown>>(request)
    if (parsed.error) return parsed.error

    const { action } = parsed.data

    // Staff + Admin moderation actions
    if (action === 'deleteOffer') {
      const { offerId } = parsed.data
      if (typeof offerId !== 'string' || !offerId) {
        return NextResponse.json({ error: 'offerId kerak' }, { status: 400 })
      }
      const ok = adminDeleteOffer(offerId, actor)
      if (!ok) return NextResponse.json({ error: 'Taklif topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true })
    }

    if (action === 'bulkDeleteOffers') {
      const { offerIds } = parsed.data
      if (!Array.isArray(offerIds) || offerIds.length === 0) {
        return NextResponse.json({ error: 'offerIds massivi kerak' }, { status: 400 })
      }
      const ids = offerIds.filter((id): id is string => typeof id === 'string')
      const count = adminBulkDeleteOffers(ids, actor)
      return NextResponse.json({ success: true, count })
    }

    if (action === 'deleteReview') {
      const { reviewId } = parsed.data
      if (typeof reviewId !== 'string' || !reviewId) {
        return NextResponse.json({ error: 'reviewId kerak' }, { status: 400 })
      }
      const ok = adminDeleteReview(reviewId, actor)
      if (!ok) return NextResponse.json({ error: 'Sharh topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true })
    }

    if (action === 'deleteChatMessage') {
      const { messageId } = parsed.data
      if (typeof messageId !== 'string' || !messageId) {
        return NextResponse.json({ error: 'messageId kerak' }, { status: 400 })
      }
      const ok = adminDeleteChatMessage(messageId, actor)
      if (!ok) return NextResponse.json({ error: 'Xabar topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true })
    }

    if (action === 'updateReport') {
      const { reportId, status, resolutionNote } = parsed.data
      if (
        typeof reportId !== 'string' || !reportId ||
        typeof status !== 'string' || !VALID_REPORT_STATUSES.has(status)
      ) {
        return NextResponse.json({ error: 'reportId va to‘g‘ri status kerak' }, { status: 400 })
      }
      const ok = updateReportStatus(
        reportId,
        status as 'pending' | 'reviewed' | 'resolved',
        actor,
        typeof resolutionNote === 'string' ? resolutionNote : undefined
      )
      if (!ok) return NextResponse.json({ error: 'Shikoyat topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true })
    }

    if (action === 'updateSwapStatus') {
      const { swapId, status } = parsed.data
      if (
        typeof swapId !== 'string' || !swapId ||
        typeof status !== 'string' || !VALID_SWAP_STATUSES.has(status as SwapRequest['status'])
      ) {
        return NextResponse.json({ error: 'swapId va to‘g‘ri almashuv holati kerak' }, { status: 400 })
      }
      const ok = adminUpdateSwapStatus(swapId, status as SwapRequest['status'], actor)
      if (!ok) return NextResponse.json({ error: 'Almashuv topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true })
    }

    if (action === 'toggleVerified') {
      const { userId } = parsed.data
      if (typeof userId !== 'number' || !Number.isInteger(userId)) {
        return NextResponse.json({ error: 'userId kerak' }, { status: 400 })
      }
      const result = toggleUserVerified(userId, actor)
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 404 })
      return NextResponse.json({ success: true, verified: result.verified })
    }

    if (action === 'setUserNote') {
      const { userId, note } = parsed.data
      if (typeof userId !== 'number' || !Number.isInteger(userId) || typeof note !== 'string') {
        return NextResponse.json({ error: 'userId va eslatma kerak' }, { status: 400 })
      }
      const ok = adminSetUserNote(userId, note, actor)
      if (!ok) return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true })
    }

    if (action === 'notifyUser') {
      const { userId, title, body } = parsed.data
      if (
        typeof userId !== 'number' || !Number.isInteger(userId) ||
        typeof title !== 'string' || title.trim().length < 2 ||
        typeof body !== 'string' || body.trim().length < 2
      ) {
        return NextResponse.json({ error: 'Sarlavha va xabar matni majburiy' }, { status: 400 })
      }
      const ok = adminSendUserNotification(userId, { title, body }, actor)
      if (!ok) return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true })
    }

    // Admin-only actions
    if (!actorIsAdmin) {
      return NextResponse.json(
        { error: 'Bu amal faqat bosh adminlar uchun ruxsat etilgan' },
        { status: 403 }
      )
    }

    if (action === 'adjustCoins') {
      const { userId, delta } = parsed.data
      if (
        typeof userId !== 'number' || !Number.isInteger(userId) ||
        typeof delta !== 'number' || !Number.isInteger(delta) ||
        Math.abs(delta) > 10000
      ) {
        return NextResponse.json({ error: 'userId va delta (butun son) kerak' }, { status: 400 })
      }
      const newCoins = adminAdjustUserCoins(userId, delta, actor)
      if (newCoins === null) return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true, coins: newCoins })
    }

    if (action === 'reviewTransaction') {
      const { txId, decision } = parsed.data
      if (
        typeof txId !== 'string' || !txId ||
        (decision !== 'completed' && decision !== 'rejected')
      ) {
        return NextResponse.json({ error: 'txId va qaror (completed/rejected) kerak' }, { status: 400 })
      }
      const result = reviewTopUpTransaction(txId, decision, actor)
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 })
      return NextResponse.json({ success: true, transaction: result.transaction, coins: result.coins })
    }

    if (action === 'createUser') {
      const { name, username, email, password, role, gender, coins } = parsed.data
      if (
        typeof name !== 'string' || name.trim().length < 2 ||
        typeof username !== 'string' || username.trim().length < 3 ||
        typeof email !== 'string' || !email.includes('@') ||
        typeof password !== 'string' || password.length < 6
      ) {
        return NextResponse.json(
          { error: 'Ism, username (min 3), email va parol (min 6) to‘g‘ri kiritilishi shart' },
          { status: 400 }
        )
      }
      const validRole: UserRole =
        typeof role === 'string' && VALID_ROLES.has(role as UserRole) ? (role as UserRole) : 'user'
      const validGender = gender === 'male' || gender === 'female' ? gender : 'other'
      const passwordHash = await bcrypt.hash(password, 10)

      const result = createUserByAdmin(
        {
          name: name.trim(),
          username: username.trim(),
          email: email.trim(),
          passwordHash,
          role: validRole,
          gender: validGender,
          coins: typeof coins === 'number' ? coins : 5,
        },
        actor
      )
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 409 })
      return NextResponse.json({ success: true, userId: result.user?.id }, { status: 201 })
    }

    if (action === 'updateRole') {
      const { userId, role } = parsed.data
      if (
        typeof userId !== 'number' || !Number.isInteger(userId) ||
        typeof role !== 'string' || !VALID_ROLES.has(role as UserRole)
      ) {
        return NextResponse.json({ error: 'userId va to‘g‘ri rol kerak' }, { status: 400 })
      }
      const result = updateUserRole(userId, role as UserRole, actor)
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    if (action === 'toggleBanned') {
      const { userId } = parsed.data
      if (typeof userId !== 'number' || !Number.isInteger(userId)) {
        return NextResponse.json({ error: 'userId kerak' }, { status: 400 })
      }
      const result = toggleUserBanned(userId, actor)
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 })
      return NextResponse.json({ success: true, banned: result.banned })
    }

    if (action === 'setBan') {
      const { userId, banned, reason, days } = parsed.data
      if (typeof userId !== 'number' || !Number.isInteger(userId) || typeof banned !== 'boolean') {
        return NextResponse.json({ error: 'userId va banned kerak' }, { status: 400 })
      }
      const result = adminSetUserBan(
        userId,
        {
          banned,
          reason: typeof reason === 'string' ? reason : undefined,
          days: typeof days === 'number' && Number.isFinite(days) ? days : undefined,
        },
        actor
      )
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 })
      return NextResponse.json({ success: true })
    }

    if (action === 'revokeSessions') {
      const { userId } = parsed.data
      if (typeof userId !== 'number' || !Number.isInteger(userId)) {
        return NextResponse.json({ error: 'userId kerak' }, { status: 400 })
      }
      const ok = adminRevokeUserSessions(userId, actor)
      if (!ok) return NextResponse.json({ error: 'Foydalanuvchi topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true })
    }

    if (action === 'broadcastSegment') {
      const { title, body, segment, username } = parsed.data
      if (
        typeof title !== 'string' || title.trim().length < 2 ||
        typeof body !== 'string' || body.trim().length < 2
      ) {
        return NextResponse.json({ error: 'Sarlavha va xabar matni majburiy' }, { status: 400 })
      }
      if (typeof segment !== 'string' || !VALID_SEGMENTS.has(segment as BroadcastSegment)) {
        return NextResponse.json({ error: 'Noto‘g‘ri auditoriya segmenti' }, { status: 400 })
      }
      const sentCount = adminBroadcastToSegment(
        {
          title,
          body,
          segment: segment as BroadcastSegment,
          username: typeof username === 'string' ? username : undefined,
        },
        actor
      )
      if (sentCount === 0) {
        return NextResponse.json({ error: 'Tanlangan auditoriyada faol foydalanuvchi topilmadi' }, { status: 400 })
      }
      return NextResponse.json({ success: true, sentCount })
    }

    if (action === 'bulkBanUsers') {
      const { userIds, banned } = parsed.data
      if (!Array.isArray(userIds) || userIds.length === 0 || typeof banned !== 'boolean') {
        return NextResponse.json({ error: 'userIds va banned kerak' }, { status: 400 })
      }
      const ids = userIds.filter((id): id is number => typeof id === 'number' && Number.isInteger(id))
      const count = adminBulkSetBanned(ids, banned, actor)
      return NextResponse.json({ success: true, count })
    }

    if (action === 'createPromo') {
      const { code, bonusCoins, bonusPercent, maxUses, description } = parsed.data
      if (typeof code !== 'string' || code.trim().length < 3) {
        return NextResponse.json({ error: 'Promo-kod kamida 3 ta belgi bo‘lishi kerak' }, { status: 400 })
      }
      const result = createPromoCode(
        {
          code,
          bonusCoins: typeof bonusCoins === 'number' ? bonusCoins : 0,
          bonusPercent: typeof bonusPercent === 'number' ? bonusPercent : 0,
          maxUses: typeof maxUses === 'number' ? maxUses : 100,
          description: typeof description === 'string' ? description : '',
        },
        actor
      )
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 })
      return NextResponse.json({ success: true, promo: result.promo }, { status: 201 })
    }

    if (action === 'togglePromo') {
      const { code } = parsed.data
      if (typeof code !== 'string' || !code) {
        return NextResponse.json({ error: 'code kerak' }, { status: 400 })
      }
      const promo = togglePromoCode(code, actor)
      if (!promo) return NextResponse.json({ error: 'Promo-kod topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true, promo })
    }

    if (action === 'deletePromo') {
      const { code } = parsed.data
      if (typeof code !== 'string' || !code) {
        return NextResponse.json({ error: 'code kerak' }, { status: 400 })
      }
      const ok = deletePromoCode(code, actor)
      if (!ok) return NextResponse.json({ error: 'Promo-kod topilmadi' }, { status: 404 })
      return NextResponse.json({ success: true })
    }

    if (action === 'saveSmtp') {
      const { host, port, secure, user, pass, from, enabled } = parsed.data
      if (typeof host !== 'string' || typeof user !== 'string') {
        return NextResponse.json({ error: 'SMTP Host va Email majburiy' }, { status: 400 })
      }
      const result = saveSmtpSettings(
        {
          host,
          port: typeof port === 'number' ? port : Number(port) || 465,
          secure: Boolean(secure),
          user,
          pass: typeof pass === 'string' ? pass : undefined,
          from: typeof from === 'string' ? from : user,
          enabled: Boolean(enabled),
        },
        actor
      )
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 })
      return NextResponse.json({ success: true, smtp: getMaskedSmtpSettings() })
    }

    if (action === 'testSmtp') {
      const { testEmail } = parsed.data
      const targetEmail =
        typeof testEmail === 'string' && testEmail.includes('@')
          ? testEmail.trim()
          : staffAuth.user.email
      const result = await sendTestSmtpEmail(targetEmail)
      if (!result.ok) {
        return NextResponse.json(
          { error: result.error || 'Test xabar yuborib bo‘lmadi' },
          { status: 502 }
        )
      }
      return NextResponse.json({
        success: true,
        message: `Test xabar ${targetEmail} manziliga yuborildi!`,
      })
    }

    if (action === 'saveOAuth') {
      const {
        googleEnabled,
        googleClientId,
        googleClientSecret,
        telegramEnabled,
        telegramBotUsername,
        telegramBotToken,
      } = parsed.data
      const result = saveOAuthSettings(
        {
          googleEnabled: Boolean(googleEnabled),
          googleClientId: typeof googleClientId === 'string' ? googleClientId : '',
          googleClientSecret: typeof googleClientSecret === 'string' ? googleClientSecret : undefined,
          telegramEnabled: Boolean(telegramEnabled),
          telegramBotUsername: typeof telegramBotUsername === 'string' ? telegramBotUsername : '',
          telegramBotToken: typeof telegramBotToken === 'string' ? telegramBotToken : undefined,
        },
        actor
      )
      if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 })
      return NextResponse.json({ success: true, oauth: getMaskedOAuthSettings() })
    }

    if (action === 'savePlatformSettings') {
      const {
        announcementEnabled,
        announcementText,
        maintenanceMode,
        signupBonusCoins,
        dailyClaimCoins,
        allowRegistrations,
      } = parsed.data
      const saved = savePlatformSettings(
        {
          announcementEnabled:
            typeof announcementEnabled === 'boolean' ? announcementEnabled : undefined,
          announcementText: typeof announcementText === 'string' ? announcementText : undefined,
          maintenanceMode: typeof maintenanceMode === 'boolean' ? maintenanceMode : undefined,
          signupBonusCoins:
            typeof signupBonusCoins === 'number' ? signupBonusCoins : undefined,
          dailyClaimCoins:
            typeof dailyClaimCoins === 'number' ? dailyClaimCoins : undefined,
          allowRegistrations:
            typeof allowRegistrations === 'boolean' ? allowRegistrations : undefined,
        },
        actor
      )
      return NextResponse.json({ success: true, platformSettings: saved })
    }

    if (action === 'broadcastNotification') {
      const { title, body } = parsed.data
      if (typeof title !== 'string' || title.trim().length < 2 || typeof body !== 'string' || body.trim().length < 2) {
        return NextResponse.json({ error: 'Sarlavha va xabar matni majburiy' }, { status: 400 })
      }
      const sentCount = adminBroadcastNotification({ title, body }, actor)
      return NextResponse.json({ success: true, sentCount })
    }

    if (action === 'clearCache') {
      const cleared = clearServerCacheByAdmin(actor)
      return NextResponse.json({ success: true, cleared, diagnostics: getSystemDiagnostics() })
    }

    return NextResponse.json({ error: 'Noma’lum amal' }, { status: 400 })
  } catch (error) {
    console.error('Admin POST error:', error)
    return NextResponse.json({ error: 'Server xatoligi' }, { status: 500 })
  }
}
