import fs from 'fs'
import crypto from 'crypto'
import { broadcastAll, sendToUser } from '@/lib/chat-bus'
import { getServerSecret } from '@/lib/auth'
import {
  clearAllCache,
  getCacheStats,
  getOrSetCache,
  invalidateCachePrefix,
} from '@/lib/cache'
import {
  DATA_DIR,
  LEGACY_JSON_FILE,
  SQLITE_FILE,
  ensureDataDirectory,
  getSqlDb,
  getSqlGeneration,
  getSqlStorageMetrics,
  initSqlEngine,
  isSqlDbReady,
  persistSqlDb,
  sqlAll,
  sqlExec,
  sqlOne,
  sqlScalar,
  sqlTransaction,
} from '@/lib/sql-storage'

export type UserRole = 'admin' | 'supporter' | 'user'

export type User = {
  id: number
  name: string
  username: string // Unikal username: @amir, @azizbek.uz
  email: string
  password: string // bcrypt hash
  avatar: string
  bio: string
  gender?: 'male' | 'female' | 'other'
  role?: UserRole
  verified?: boolean
  banned?: boolean
  coins: number
  phone?: string
  telegram?: string
  whatsapp?: string
  unlockedOfferIds?: string[]
  favoriteOfferIds?: string[]
  hideExternalContacts?: boolean
  googleId?: string
  telegramId?: string
  authProvider?: 'email' | 'google' | 'telegram'
  lastClaimDate?: string
  banReason?: string
  bannedUntil?: string
  adminNote?: string
  lastLoginAt?: string
  sessionsRevokedAt?: string
  createdAt: string
}

export type OfferItem = {
  id: string
  userId?: number
  name: string
  username?: string
  avatar: string
  language: 'UZ' | 'RU' | 'EN'
  rating: string
  reviewsCount?: number
  verified?: boolean
  canTeach: string
  wantsToLearn: string
  category: string
  description: string
  location?: string // Joylashuv: Masalan "Toshkent, Chilonzor"
  gender?: 'male' | 'female' | 'other'
  contact: string
  phone?: string
  telegram?: string
  whatsapp?: string
  paused?: boolean
  createdAt: string
  updatedAt?: string
}

export type PublicUser = {
  id: number
  name: string
  username: string
  avatar: string
  bio: string
  gender?: 'male' | 'female' | 'other'
  role?: UserRole
  coins?: number
  rating?: string
  reviewsCount?: number
  verified?: boolean
  banned?: boolean
  offersCount: number
  skillsTeach: string[]
  skillsLearn: string[]
  location?: string
  phone?: string
  telegram?: string
  whatsapp?: string
  createdAt: string
}

export type CoinPackId = 'start' | 'popular' | 'pro' | 'vip'

export type CoinPack = {
  id: CoinPackId
  title: string
  subtitle: string
  baseCoins: number
  bonusCoins: number
  totalCoins: number
  priceUzs: number
  badge?: string
  popular?: boolean
}

export type PromoCode = {
  code: string
  bonusCoins: number
  bonusPercent: number
  maxUses: number
  usedCount: number
  active: boolean
  description?: string
  createdAt: string
}

export type CoinTransaction = {
  id: string
  userId: number
  userName: string
  userUsername: string
  type: 'topup' | 'spend' | 'daily_bonus' | 'admin_adjust'
  packId?: CoinPackId
  packTitle?: string
  coinsDelta: number
  amountUzs: number
  provider?: 'payme' | 'click' | 'uzum'
  paymentRef?: string
  promoCode?: string
  status: 'pending' | 'completed' | 'rejected'
  note?: string
  reviewedBy?: string
  createdAt: string
}

export type AdminLog = {
  id: string
  actorId: number
  actorUsername: string
  actorRole: UserRole
  action: string
  target: string
  details?: string
  createdAt: string
}

export type ReportItem = {
  id: string
  reporterId?: number
  reporterName?: string
  reporterUsername?: string
  targetType: 'offer' | 'user' | 'platform'
  targetId?: string
  targetName?: string
  targetUsername?: string
  reason: 'spam' | 'scam' | 'offensive' | 'fake' | 'other'
  reasonTitle: string
  description: string
  status: 'pending' | 'reviewed' | 'resolved'
  resolutionNote?: string
  createdAt: string
}

export type PlatformSettings = {
  announcementEnabled: boolean
  announcementText: string
  maintenanceMode: boolean
  signupBonusCoins: number
  dailyClaimCoins: number
  allowRegistrations: boolean
  updatedAt: string
}

export type OtpChallenge = {
  email: string
  purpose: 'login' | 'register' | 'reset'
  codeHash: string
  expiresAt: number
  attempts: number
}

export type SmtpSettings = {
  host: string
  port: number
  secure: boolean
  user: string
  pass: string
  from: string
  enabled: boolean
  updatedAt?: string
}

export type OAuthSettings = {
  googleEnabled: boolean
  googleClientId: string
  googleClientSecret: string
  telegramEnabled: boolean
  telegramBotUsername: string
  telegramBotToken: string
  updatedAt?: string
}

export type UserReview = {
  id: string
  targetUserId?: number
  targetUsername: string
  reviewerId: number
  reviewerName: string
  reviewerUsername: string
  reviewerAvatar?: string
  rating: number
  comment: string
  createdAt: string
}

export type SwapRequest = {
  id: string
  offerId: string
  offerCanTeach: string
  offerWantsToLearn: string
  senderId: number
  senderName: string
  senderUsername: string
  receiverId?: number
  receiverName: string
  receiverUsername: string
  proposedSkill: string
  message: string
  format?: 'online' | 'offline' | 'hybrid'
  scheduleNote?: string
  status: 'pending' | 'accepted' | 'declined' | 'completed' | 'cancelled'
  createdAt: string
  updatedAt: string
}

export type AppNotification = {
  id: string
  userId: number
  type: 'swap_request' | 'swap_update' | 'review' | 'payment' | 'system'
  title: string
  body: string
  read: boolean
  createdAt: string
}

export type ChatConversation = {
  id: string
  type: 'community' | 'private'
  participants: number[]
  lastMessage?: string
  lastMessageAt?: string
  createdAt: string
}

export type ChatMessage = {
  id: string
  conversationId: string
  senderId: number
  senderName: string
  senderUsername: string
  senderAvatar?: string
  senderRole?: UserRole
  senderVerified?: boolean
  text: string
  readBy: number[]
  createdAt: string
}

export type AssistantMessage = {
  id: string
  userId: number
  role: 'user' | 'assistant'
  text: string
  locale: 'UZ' | 'RU' | 'EN'
  source?: 'rule' | 'gemini' | 'fallback'
  createdAt: string
}

export type DatabaseSchema = {
  users: User[]
  offers: OfferItem[]
  reports?: ReportItem[]
  transactions?: CoinTransaction[]
  promoCodes?: PromoCode[]
  adminLogs?: AdminLog[]
  otpChallenges?: OtpChallenge[]
  smtpSettings?: SmtpSettings
  reviews?: UserReview[]
  swaps?: SwapRequest[]
  notifications?: AppNotification[]
  conversations?: ChatConversation[]
  chatMessages?: ChatMessage[]
  assistantMessages?: AssistantMessage[]
}

export const COIN_PRICE_UZS = 1000 // 1 tanga = 1,000 UZS

export const COIN_PACKS: CoinPack[] = [
  {
    id: 'start',
    title: 'Start',
    subtitle: 'Sinab ko‘rish uchun',
    baseCoins: 5,
    bonusCoins: 0,
    totalCoins: 5,
    priceUzs: 5000,
  },
  {
    id: 'popular',
    title: 'Ommabop',
    subtitle: '+20% bepul bonus',
    baseCoins: 15,
    bonusCoins: 3,
    totalCoins: 18,
    priceUzs: 15000,
    badge: 'Mashhur',
    popular: true,
  },
  {
    id: 'pro',
    title: 'Pro',
    subtitle: '+30% bepul bonus',
    baseCoins: 30,
    bonusCoins: 9,
    totalCoins: 39,
    priceUzs: 30000,
    badge: 'Eng foydali',
  },
  {
    id: 'vip',
    title: 'VIP',
    subtitle: '+40% bepul bonus',
    baseCoins: 50,
    bonusCoins: 20,
    totalCoins: 70,
    priceUzs: 50000,
    badge: 'Maksimal',
  },
]

const DEFAULT_PROMO_CODES: PromoCode[] = [
  {
    code: 'WELCOME',
    bonusCoins: 3,
    bonusPercent: 0,
    maxUses: 1000,
    usedCount: 0,
    active: true,
    description: 'Yangi foydalanuvchilar uchun +3 bonus tanga',
    createdAt: new Date().toISOString(),
  },
  {
    code: 'SWAPLY20',
    bonusCoins: 0,
    bonusPercent: 20,
    maxUses: 500,
    usedCount: 0,
    active: true,
    description: 'Paketga +20% qo‘shimcha bonus tanga',
    createdAt: new Date().toISOString(),
  },
]

const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  announcementEnabled: false,
  announcementText: '',
  maintenanceMode: false,
  signupBonusCoins: 5,
  dailyClaimCoins: 1,
  allowRegistrations: true,
  updatedAt: new Date().toISOString(),
}

const DEFAULT_OFFERS: OfferItem[] = []

// In-memory cache to avoid synchronous disk reads & JSON.parse on every API call
let cachedDb: DatabaseSchema | null = null
let cachedMtimeMs = 0
let cachedGeneration = -1

function normalizeDbData(data: DatabaseSchema): boolean {
  let modified = false

  if (!Array.isArray(data.users)) {
    data.users = []
    modified = true
  }
  if (!Array.isArray(data.offers)) {
    data.offers = []
    modified = true
  }
  if (!Array.isArray(data.reports)) {
    data.reports = []
    modified = true
  }
  if (!Array.isArray(data.transactions)) {
    data.transactions = []
    modified = true
  }
  if (!Array.isArray(data.promoCodes) || data.promoCodes.length === 0) {
    data.promoCodes = DEFAULT_PROMO_CODES.map((p) => ({ ...p }))
    modified = true
  }
  if (!Array.isArray(data.adminLogs)) {
    data.adminLogs = []
    modified = true
  }
  if (!Array.isArray(data.reviews)) {
    data.reviews = []
    modified = true
  }
  if (!Array.isArray(data.swaps)) {
    data.swaps = []
    modified = true
  }
  if (!Array.isArray(data.notifications)) {
    data.notifications = []
    modified = true
  }
  if (!Array.isArray(data.conversations) || data.conversations.length === 0) {
    const existingConvs = Array.isArray(data.conversations) ? data.conversations : []
    if (!existingConvs.some((c) => c.id === 'community')) {
      existingConvs.unshift({
        id: 'community',
        type: 'community',
        participants: [],
        lastMessage: 'Swaply Community chatiga xush kelibsiz!',
        lastMessageAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      })
    }
    data.conversations = existingConvs
    modified = true
  }
  if (!Array.isArray(data.chatMessages)) {
    data.chatMessages = []
    modified = true
  }
  if (!Array.isArray(data.assistantMessages)) {
    data.assistantMessages = []
    modified = true
  }

  const userById = new Map<number, User>()

  data.users.forEach((u, idx) => {
    if (!u.username || !u.username.trim()) {
      let base = u.email ? u.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_') : `user_${u.id}`
      if (base.length < 3) base = `user_${base}_${idx}`
      u.username = base
      modified = true
    }
    if (!u.gender) {
      u.gender = 'other'
      modified = true
    }
    if (!Array.isArray(u.favoriteOfferIds)) {
      u.favoriteOfferIds = []
      modified = true
    }
    if (u.username === 'amir' && u.role !== 'admin') {
      u.role = 'admin'
      modified = true
    }
    userById.set(u.id, u)
  })

  const userByUsername = new Map<string, User>()
  for (const u of data.users) {
    if (u.username) userByUsername.set(u.username.toLowerCase(), u)
  }

  data.offers.forEach((o) => {
    if (!o.telegram && o.contact && o.contact.trim().startsWith('@')) {
      o.telegram = o.contact.trim()
      modified = true
    }
    if (!o.username && o.userId) {
      const author = userById.get(o.userId)
      if (author?.username) {
        o.username = author.username
        if (!o.gender && author.gender) o.gender = author.gender
        modified = true
      }
    }
    if (!o.userId && o.username) {
      const cleanU = o.username.toLowerCase().trim().replace(/^@/, '')
      const author = userByUsername.get(cleanU)
      if (author) {
        o.userId = author.id
        modified = true
      }
    }
    if (!o.location) {
      o.location = 'Toshkent'
      modified = true
    }
    if (!o.gender) {
      o.gender = 'other'
      modified = true
    }
  })

  return modified
}

function parseJsonArray<T>(raw: unknown, fallback: T[] = []): T[] {
  if (typeof raw !== 'string' || !raw.trim()) return fallback
  try {
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as T[]) : fallback
  } catch {
    return fallback
  }
}

function readSchemaFromSql(): DatabaseSchema {
  const users = sqlAll<Record<string, unknown>>('SELECT * FROM users ORDER BY id ASC').map(
    (r): User => ({
      id: Number(r.id),
      name: String(r.name || ''),
      username: String(r.username || ''),
      email: String(r.email || ''),
      password: String(r.password || ''),
      avatar: String(r.avatar || ''),
      bio: String(r.bio || ''),
      gender: (r.gender as User['gender']) || 'other',
      role: (r.role as UserRole) || 'user',
      verified: Boolean(r.verified),
      banned: Boolean(r.banned),
      coins: Number(r.coins ?? 0),
      phone: r.phone ? String(r.phone) : undefined,
      telegram: r.telegram ? String(r.telegram) : undefined,
      whatsapp: r.whatsapp ? String(r.whatsapp) : undefined,
      unlockedOfferIds: parseJsonArray<string>(r.unlocked_offer_ids),
      favoriteOfferIds: parseJsonArray<string>(r.favorite_offer_ids),
      hideExternalContacts: Boolean(r.hide_external_contacts),
      googleId: r.google_id ? String(r.google_id) : undefined,
      telegramId: r.telegram_id ? String(r.telegram_id) : undefined,
      authProvider:
        r.auth_provider === 'google' || r.auth_provider === 'telegram'
          ? r.auth_provider
          : 'email',
      lastClaimDate: r.last_claim_date ? String(r.last_claim_date) : undefined,
      banReason: r.ban_reason ? String(r.ban_reason) : undefined,
      bannedUntil: r.banned_until ? String(r.banned_until) : undefined,
      adminNote: r.admin_note ? String(r.admin_note) : undefined,
      lastLoginAt: r.last_login_at ? String(r.last_login_at) : undefined,
      sessionsRevokedAt: r.sessions_revoked_at ? String(r.sessions_revoked_at) : undefined,
      createdAt: String(r.created_at || new Date().toISOString()),
    })
  )

  const offers = sqlAll<Record<string, unknown>>(
    'SELECT * FROM offers ORDER BY created_at DESC'
  ).map(
    (r): OfferItem => ({
      id: String(r.id),
      userId: r.user_id !== null && r.user_id !== undefined ? Number(r.user_id) : undefined,
      name: String(r.name || ''),
      username: r.username ? String(r.username) : undefined,
      avatar: String(r.avatar || ''),
      language: (r.language as OfferItem['language']) || 'UZ',
      rating: String(r.rating || '5.0'),
      reviewsCount: r.reviews_count !== null && r.reviews_count !== undefined ? Number(r.reviews_count) : undefined,
      verified: Boolean(r.verified),
      canTeach: String(r.can_teach || ''),
      wantsToLearn: String(r.wants_to_learn || ''),
      category: String(r.category || ''),
      description: String(r.description || ''),
      location: r.location ? String(r.location) : 'Toshkent',
      gender: (r.gender as OfferItem['gender']) || 'other',
      contact: String(r.contact || ''),
      phone: r.phone ? String(r.phone) : undefined,
      telegram: r.telegram ? String(r.telegram) : undefined,
      whatsapp: r.whatsapp ? String(r.whatsapp) : undefined,
      paused: Boolean(r.paused),
      createdAt: String(r.created_at || new Date().toISOString()),
      updatedAt: r.updated_at ? String(r.updated_at) : undefined,
    })
  )

  const reports = sqlAll<Record<string, unknown>>(
    'SELECT * FROM reports ORDER BY created_at DESC'
  ).map(
    (r): ReportItem => ({
      id: String(r.id),
      reporterId: r.reporter_id !== null && r.reporter_id !== undefined ? Number(r.reporter_id) : undefined,
      reporterName: r.reporter_name ? String(r.reporter_name) : undefined,
      reporterUsername: r.reporter_username ? String(r.reporter_username) : undefined,
      targetType: (r.target_type as ReportItem['targetType']) || 'offer',
      targetId: r.target_id ? String(r.target_id) : undefined,
      targetName: r.target_name ? String(r.target_name) : undefined,
      targetUsername: r.target_username ? String(r.target_username) : undefined,
      reason: (r.reason as ReportItem['reason']) || 'other',
      reasonTitle: String(r.reason_title || ''),
      description: String(r.description || ''),
      status: (r.status as ReportItem['status']) || 'pending',
      resolutionNote: r.resolution_note ? String(r.resolution_note) : undefined,
      createdAt: String(r.created_at || new Date().toISOString()),
    })
  )

  const transactions = sqlAll<Record<string, unknown>>(
    'SELECT * FROM coin_transactions ORDER BY created_at DESC'
  ).map(
    (r): CoinTransaction => ({
      id: String(r.id),
      userId: Number(r.user_id),
      userName: String(r.user_name || ''),
      userUsername: String(r.user_username || ''),
      type: (r.type as CoinTransaction['type']) || 'spend',
      packId: r.pack_id ? (String(r.pack_id) as CoinPackId) : undefined,
      packTitle: r.pack_title ? String(r.pack_title) : undefined,
      coinsDelta: Number(r.coins_delta ?? 0),
      amountUzs: Number(r.amount_uzs ?? 0),
      provider: r.provider ? (String(r.provider) as CoinTransaction['provider']) : undefined,
      paymentRef: r.payment_ref ? String(r.payment_ref) : undefined,
      promoCode: r.promo_code ? String(r.promo_code) : undefined,
      status: (r.status as CoinTransaction['status']) || 'completed',
      note: r.note ? String(r.note) : undefined,
      reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
      createdAt: String(r.created_at || new Date().toISOString()),
    })
  )

  const promoCodes = sqlAll<Record<string, unknown>>('SELECT * FROM promo_codes ORDER BY created_at DESC').map(
    (r): PromoCode => ({
      code: String(r.code),
      bonusCoins: Number(r.bonus_coins ?? 0),
      bonusPercent: Number(r.bonus_percent ?? 0),
      maxUses: Number(r.max_uses ?? 100),
      usedCount: Number(r.used_count ?? 0),
      active: Boolean(r.active),
      description: r.description ? String(r.description) : undefined,
      createdAt: String(r.created_at || new Date().toISOString()),
    })
  )

  const adminLogs = sqlAll<Record<string, unknown>>('SELECT * FROM admin_logs ORDER BY created_at DESC').map(
    (r): AdminLog => ({
      id: String(r.id),
      actorId: Number(r.actor_id),
      actorUsername: String(r.actor_username || ''),
      actorRole: (r.actor_role as UserRole) || 'admin',
      action: String(r.action || ''),
      target: String(r.target || ''),
      details: r.details ? String(r.details) : undefined,
      createdAt: String(r.created_at || new Date().toISOString()),
    })
  )

  const otpChallenges = sqlAll<Record<string, unknown>>('SELECT * FROM otp_challenges').map(
    (r): OtpChallenge => ({
      email: String(r.email || ''),
      purpose: (r.purpose as OtpChallenge['purpose']) || 'login',
      codeHash: String(r.code_hash || ''),
      expiresAt: Number(r.expires_at ?? 0),
      attempts: Number(r.attempts ?? 0),
    })
  )

  const smtpRow = sqlOne<Record<string, unknown>>('SELECT * FROM smtp_settings WHERE id = 1')
  const smtpSettings: SmtpSettings | undefined = smtpRow
    ? {
        host: String(smtpRow.host || 'smtp.gmail.com'),
        port: Number(smtpRow.port ?? 465),
        secure: Boolean(smtpRow.secure),
        user: String(smtpRow.user || ''),
        pass: String(smtpRow.pass || ''),
        from: String(smtpRow.from_addr || ''),
        enabled: Boolean(smtpRow.enabled),
        updatedAt: smtpRow.updated_at ? String(smtpRow.updated_at) : undefined,
      }
    : undefined

  const reviews = sqlAll<Record<string, unknown>>('SELECT * FROM reviews ORDER BY created_at DESC').map(
    (r): UserReview => ({
      id: String(r.id),
      targetUserId: r.target_user_id !== null && r.target_user_id !== undefined ? Number(r.target_user_id) : undefined,
      targetUsername: String(r.target_username || ''),
      reviewerId: Number(r.reviewer_id),
      reviewerName: String(r.reviewer_name || ''),
      reviewerUsername: String(r.reviewer_username || ''),
      reviewerAvatar: r.reviewer_avatar ? String(r.reviewer_avatar) : undefined,
      rating: Number(r.rating ?? 5),
      comment: String(r.comment || ''),
      createdAt: String(r.created_at || new Date().toISOString()),
    })
  )

  const swaps = sqlAll<Record<string, unknown>>('SELECT * FROM swaps ORDER BY created_at DESC').map(
    (r): SwapRequest => ({
      id: String(r.id),
      offerId: String(r.offer_id),
      offerCanTeach: String(r.offer_can_teach || ''),
      offerWantsToLearn: String(r.offer_wants_to_learn || ''),
      senderId: Number(r.sender_id),
      senderName: String(r.sender_name || ''),
      senderUsername: String(r.sender_username || ''),
      receiverId: r.receiver_id !== null && r.receiver_id !== undefined ? Number(r.receiver_id) : undefined,
      receiverName: String(r.receiver_name || ''),
      receiverUsername: String(r.receiver_username || ''),
      proposedSkill: String(r.proposed_skill || ''),
      message: String(r.message || ''),
      format: (r.format as SwapRequest['format']) || 'online',
      scheduleNote: r.schedule_note ? String(r.schedule_note) : undefined,
      status: (r.status as SwapRequest['status']) || 'pending',
      createdAt: String(r.created_at || new Date().toISOString()),
      updatedAt: String(r.updated_at || new Date().toISOString()),
    })
  )

  const notifications = sqlAll<Record<string, unknown>>(
    'SELECT * FROM notifications ORDER BY created_at DESC LIMIT 1000'
  ).map(
    (r): AppNotification => ({
      id: String(r.id),
      userId: Number(r.user_id),
      type: (r.type as AppNotification['type']) || 'system',
      title: String(r.title || ''),
      body: String(r.body || ''),
      read: Boolean(r.read),
      createdAt: String(r.created_at || new Date().toISOString()),
    })
  )

  const conversations = sqlAll<Record<string, unknown>>(
    'SELECT * FROM chat_conversations ORDER BY COALESCE(last_message_at, created_at) DESC'
  ).map(
    (r): ChatConversation => ({
      id: String(r.id),
      type: (r.type as ChatConversation['type']) || 'private',
      participants: parseJsonArray<number>(r.participants),
      lastMessage: r.last_message ? String(r.last_message) : undefined,
      lastMessageAt: r.last_message_at ? String(r.last_message_at) : undefined,
      createdAt: String(r.created_at || new Date().toISOString()),
    })
  )

  const chatMessages = sqlAll<Record<string, unknown>>(
    'SELECT * FROM chat_messages ORDER BY created_at ASC'
  ).map(
    (r): ChatMessage => ({
      id: String(r.id),
      conversationId: String(r.conversation_id),
      senderId: Number(r.sender_id),
      senderName: String(r.sender_name || ''),
      senderUsername: String(r.sender_username || ''),
      senderAvatar: r.sender_avatar ? String(r.sender_avatar) : undefined,
      senderRole: (r.sender_role as UserRole) || 'user',
      senderVerified: Boolean(r.sender_verified),
      text: String(r.text || ''),
      readBy: parseJsonArray<number>(r.read_by),
      createdAt: String(r.created_at || new Date().toISOString()),
    })
  )

  const assistantMessages = sqlAll<Record<string, unknown>>(
    'SELECT * FROM assistant_messages ORDER BY created_at ASC'
  ).map(
    (r): AssistantMessage => ({
      id: String(r.id),
      userId: Number(r.user_id),
      role: (r.role as 'user' | 'assistant') || 'user',
      text: String(r.text || ''),
      locale: (r.locale as AssistantMessage['locale']) || 'UZ',
      source: (r.source as AssistantMessage['source']) || 'rule',
      createdAt: String(r.created_at || new Date().toISOString()),
    })
  )

  return {
    users,
    offers,
    reports,
    transactions,
    promoCodes,
    adminLogs,
    otpChallenges,
    smtpSettings,
    reviews,
    swaps,
    notifications,
    conversations,
    chatMessages,
    assistantMessages,
  }
}

function writeSchemaToSql(data: DatabaseSchema): void {
  sqlTransaction((db) => {
    const tablesToClear = [
      'users',
      'offers',
      'reports',
      'coin_transactions',
      'promo_codes',
      'admin_logs',
      'otp_challenges',
      'reviews',
      'swaps',
      'notifications',
      'chat_conversations',
      'chat_messages',
      'assistant_messages',
    ]
    for (const tbl of tablesToClear) {
      db.run(`DELETE FROM ${tbl}`)
    }

    for (const u of data.users || []) {
      db.run(
        `INSERT INTO users (id, name, username, email, password, avatar, bio, gender, role, verified, banned, coins, phone, telegram, whatsapp, unlocked_offer_ids, favorite_offer_ids, hide_external_contacts, google_id, telegram_id, auth_provider, last_claim_date, ban_reason, banned_until, admin_note, last_login_at, sessions_revoked_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          u.id,
          u.name,
          u.username,
          u.email,
          u.password,
          u.avatar || '',
          u.bio || '',
          u.gender || 'other',
          u.role || 'user',
          u.verified ? 1 : 0,
          u.banned ? 1 : 0,
          u.coins ?? 0,
          u.phone || '',
          u.telegram || '',
          u.whatsapp || '',
          JSON.stringify(u.unlockedOfferIds || []),
          JSON.stringify(u.favoriteOfferIds || []),
          u.hideExternalContacts ? 1 : 0,
          u.googleId || '',
          u.telegramId || '',
          u.authProvider || 'email',
          u.lastClaimDate || null,
          u.banReason || '',
          u.bannedUntil || null,
          u.adminNote || '',
          u.lastLoginAt || null,
          u.sessionsRevokedAt || null,
          u.createdAt || new Date().toISOString(),
        ]
      )
    }

    for (const o of data.offers || []) {
      db.run(
        `INSERT INTO offers (id, user_id, name, username, avatar, language, rating, reviews_count, verified, can_teach, wants_to_learn, category, description, location, gender, contact, phone, telegram, whatsapp, paused, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          o.id,
          o.userId ?? null,
          o.name,
          o.username || '',
          o.avatar || '',
          o.language || 'UZ',
          o.rating || '5.0',
          o.reviewsCount ?? 0,
          o.verified ? 1 : 0,
          o.canTeach,
          o.wantsToLearn,
          o.category,
          o.description,
          o.location || 'Toshkent',
          o.gender || 'other',
          o.contact || '',
          o.phone || '',
          o.telegram || '',
          o.whatsapp || '',
          o.paused ? 1 : 0,
          o.createdAt || new Date().toISOString(),
          o.updatedAt || null,
        ]
      )
    }

    for (const r of data.reports || []) {
      db.run(
        `INSERT INTO reports (id, reporter_id, reporter_name, reporter_username, target_type, target_id, target_name, target_username, reason, reason_title, description, status, resolution_note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          r.id,
          r.reporterId ?? null,
          r.reporterName || '',
          r.reporterUsername || '',
          r.targetType,
          r.targetId || '',
          r.targetName || '',
          r.targetUsername || '',
          r.reason,
          r.reasonTitle,
          r.description,
          r.status || 'pending',
          r.resolutionNote || '',
          r.createdAt || new Date().toISOString(),
        ]
      )
    }

    for (const tx of data.transactions || []) {
      db.run(
        `INSERT INTO coin_transactions (id, user_id, user_name, user_username, type, pack_id, pack_title, coins_delta, amount_uzs, provider, payment_ref, promo_code, status, note, reviewed_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          tx.id,
          tx.userId,
          tx.userName,
          tx.userUsername,
          tx.type,
          tx.packId || null,
          tx.packTitle || null,
          tx.coinsDelta,
          tx.amountUzs ?? 0,
          tx.provider || null,
          tx.paymentRef || null,
          tx.promoCode || null,
          tx.status,
          tx.note || null,
          tx.reviewedBy || null,
          tx.createdAt || new Date().toISOString(),
        ]
      )
    }

    for (const p of data.promoCodes || []) {
      db.run(
        `INSERT INTO promo_codes (code, bonus_coins, bonus_percent, max_uses, used_count, active, description, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          p.code,
          p.bonusCoins ?? 0,
          p.bonusPercent ?? 0,
          p.maxUses ?? 100,
          p.usedCount ?? 0,
          p.active ? 1 : 0,
          p.description || '',
          p.createdAt || new Date().toISOString(),
        ]
      )
    }

    for (const l of data.adminLogs || []) {
      db.run(
        `INSERT INTO admin_logs (id, actor_id, actor_username, actor_role, action, target, details, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          l.id,
          l.actorId,
          l.actorUsername,
          l.actorRole,
          l.action,
          l.target,
          l.details || '',
          l.createdAt || new Date().toISOString(),
        ]
      )
    }

    for (const otp of data.otpChallenges || []) {
      db.run(
        `INSERT INTO otp_challenges (email, purpose, code_hash, expires_at, attempts)
         VALUES (?, ?, ?, ?, ?)`,
        [otp.email, otp.purpose, otp.codeHash, otp.expiresAt, otp.attempts]
      )
    }

    if (data.smtpSettings) {
      const s = data.smtpSettings
      db.run(
        `INSERT OR REPLACE INTO smtp_settings (id, host, port, secure, user, pass, from_addr, enabled, updated_at)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [s.host, s.port, s.secure ? 1 : 0, s.user, s.pass, s.from, s.enabled ? 1 : 0, s.updatedAt || null]
      )
    }

    for (const rev of data.reviews || []) {
      db.run(
        `INSERT INTO reviews (id, target_user_id, target_username, reviewer_id, reviewer_name, reviewer_username, reviewer_avatar, rating, comment, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          rev.id,
          rev.targetUserId ?? null,
          rev.targetUsername,
          rev.reviewerId,
          rev.reviewerName,
          rev.reviewerUsername,
          rev.reviewerAvatar || '',
          rev.rating,
          rev.comment,
          rev.createdAt || new Date().toISOString(),
        ]
      )
    }

    for (const sw of data.swaps || []) {
      db.run(
        `INSERT INTO swaps (id, offer_id, offer_can_teach, offer_wants_to_learn, sender_id, sender_name, sender_username, receiver_id, receiver_name, receiver_username, proposed_skill, message, format, schedule_note, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          sw.id,
          sw.offerId,
          sw.offerCanTeach,
          sw.offerWantsToLearn,
          sw.senderId,
          sw.senderName,
          sw.senderUsername,
          sw.receiverId ?? null,
          sw.receiverName,
          sw.receiverUsername,
          sw.proposedSkill,
          sw.message || '',
          sw.format || 'online',
          sw.scheduleNote || '',
          sw.status || 'pending',
          sw.createdAt || new Date().toISOString(),
          sw.updatedAt || new Date().toISOString(),
        ]
      )
    }

    for (const n of data.notifications || []) {
      db.run(
        `INSERT INTO notifications (id, user_id, type, title, body, read, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [n.id, n.userId, n.type, n.title, n.body, n.read ? 1 : 0, n.createdAt || new Date().toISOString()]
      )
    }

    for (const c of data.conversations || []) {
      db.run(
        `INSERT INTO chat_conversations (id, type, participants, last_message, last_message_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          c.id,
          c.type,
          JSON.stringify(c.participants || []),
          c.lastMessage || '',
          c.lastMessageAt || null,
          c.createdAt || new Date().toISOString(),
        ]
      )
    }

    for (const m of data.chatMessages || []) {
      db.run(
        `INSERT INTO chat_messages (id, conversation_id, sender_id, sender_name, sender_username, sender_avatar, sender_role, sender_verified, text, read_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          m.id,
          m.conversationId,
          m.senderId,
          m.senderName,
          m.senderUsername,
          m.senderAvatar || '',
          m.senderRole || 'user',
          m.senderVerified ? 1 : 0,
          m.text,
          JSON.stringify(m.readBy || []),
          m.createdAt || new Date().toISOString(),
        ]
      )
    }

    for (const a of data.assistantMessages || []) {
      db.run(
        `INSERT INTO assistant_messages (id, user_id, role, text, locale, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          a.id,
          a.userId,
          a.role,
          a.text,
          a.locale || 'UZ',
          a.source || 'rule',
          a.createdAt || new Date().toISOString(),
        ]
      )
    }
  })

  persistSqlDb()
}

export async function ensureDbReady(): Promise<void> {
  await initSqlEngine()

  // Ensure singleton platform_settings row
  const settingsRow = sqlOne('SELECT id FROM platform_settings WHERE id = 1')
  if (!settingsRow) {
    sqlExec(
      `INSERT INTO platform_settings (id, announcement_enabled, announcement_text, maintenance_mode, signup_bonus_coins, daily_claim_coins, allow_registrations, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
      [
        DEFAULT_PLATFORM_SETTINGS.announcementEnabled ? 1 : 0,
        DEFAULT_PLATFORM_SETTINGS.announcementText,
        DEFAULT_PLATFORM_SETTINGS.maintenanceMode ? 1 : 0,
        DEFAULT_PLATFORM_SETTINGS.signupBonusCoins,
        DEFAULT_PLATFORM_SETTINGS.dailyClaimCoins,
        DEFAULT_PLATFORM_SETTINGS.allowRegistrations ? 1 : 0,
        new Date().toISOString(),
      ]
    )
    persistSqlDb()
  }

  const offersCount = Number(sqlScalar<number>('SELECT COUNT(*) FROM offers') || 0)
  const usersCount = Number(sqlScalar<number>('SELECT COUNT(*) FROM users') || 0)

  // Bo'sh bazani faqat bir marta (jarayon boshida) to'ldiramiz. Aks holda birinchi foydalanuvchi
  // ro'yxatdan o'tguncha har so'rovda qayta "seed" qilinib, OTP kodlari o'chib ketardi.
  const seedState = globalThis as { __swaplySeedChecked?: boolean }
  const shouldSeed = offersCount === 0 && usersCount === 0 && !seedState.__swaplySeedChecked
  seedState.__swaplySeedChecked = true

  if (shouldSeed) {
    ensureDataDirectory()
    if (fs.existsSync(LEGACY_JSON_FILE)) {
      try {
        const raw = fs.readFileSync(LEGACY_JSON_FILE, 'utf-8')
        const legacyData = JSON.parse(raw) as DatabaseSchema
        normalizeDbData(legacyData)
        writeSchemaToSql(legacyData)
        cachedDb = legacyData
        cachedMtimeMs = Date.now()
        cachedGeneration = getSqlGeneration()
        console.info('[Swaply SQL] Legacy data/swaply.json SQLite bazasiga muvaffaqiyatli ko‘chirildi.')
        return
      } catch (err) {
        console.error('[Swaply SQL] Legacy JSON import error, seeding defaults:', err)
      }
    }

    const initialData: DatabaseSchema = {
      users: [],
      offers: DEFAULT_OFFERS.map((o) => ({ ...o })),
      reports: [],
      transactions: [],
      promoCodes: DEFAULT_PROMO_CODES.map((p) => ({ ...p })),
      adminLogs: [],
    }
    normalizeDbData(initialData)
    writeSchemaToSql(initialData)
    cachedDb = initialData
    cachedMtimeMs = Date.now()
    cachedGeneration = getSqlGeneration()
    return
  }

  if (!cachedDb || cachedGeneration !== getSqlGeneration()) {
    ensureDbFile()
  }
}

function writeDbFile(data: DatabaseSchema): void {
  writeSchemaToSql(data)
  cachedDb = data
  cachedMtimeMs = Date.now()
  cachedGeneration = getSqlGeneration()
  invalidateCachePrefix('offers:')
  invalidateCachePrefix('users:')
  invalidateCachePrefix('stats:')
  invalidateCachePrefix('admin:')
  invalidateCachePrefix('settings:')
}

function ensureDbFile(): DatabaseSchema {
  if (!isSqlDbReady()) {
    throw new Error('SQLite bazasi hali ishga tushmagan. Avval await ensureDbReady() chaqiring.')
  }
  if (cachedDb && cachedGeneration === getSqlGeneration()) {
    liftExpiredBans(cachedDb)
    return cachedDb
  }
  const data = readSchemaFromSql()
  const modified = normalizeDbData(data)
  if (modified) {
    writeSchemaToSql(data)
  }
  cachedDb = data
  cachedMtimeMs = Date.now()
  cachedGeneration = getSqlGeneration()
  liftExpiredBans(data)
  return data
}

let lastBanSweepAt = 0

/** Muddatli bloklash tugagan foydalanuvchilarni avtomatik blokdan chiqaradi. */
function liftExpiredBans(db: DatabaseSchema): void {
  const now = Date.now()
  if (now - lastBanSweepAt < 30_000) return
  lastBanSweepAt = now
  let changed = false
  for (const u of db.users) {
    if (u.banned && u.bannedUntil) {
      const until = Date.parse(u.bannedUntil)
      if (Number.isFinite(until) && until <= now) {
        u.banned = false
        u.bannedUntil = undefined
        u.banReason = undefined
        changed = true
      }
    }
  }
  if (changed) writeDbFile(db)
}

function getTodayTashkent(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date())
}

// ---------------- USERNAME FORMAT VALIDATION ----------------
// Belgilari: faqat lotin harflari, raqamlar, '.' va '_'
// Nuqta va tagchiziq oldida va oxirida kelishi mumkin emas
// Ketma-ket kelishi mumkin emas, faqat so'z o'rtasida bo'lishi mumkin
// Nojo'iz so'zlar taqiqlanadi
export function validateUsernameFormat(rawUsername: string): { valid: boolean; error?: string; clean: string } {
  let clean = (rawUsername || '').trim()
  if (clean.startsWith('@')) {
    clean = clean.slice(1)
  }
  clean = clean.toLowerCase()

  if (!clean || clean.length < 3) {
    return { valid: false, error: 'Username kamida 3 ta belgidan iborat bo‘lishi kerak', clean }
  }

  if (clean.length > 24) {
    return { valid: false, error: 'Username ko‘pi bilan 24 ta belgidan oshmasligi kerak', clean }
  }

  if (clean.startsWith('.') || clean.startsWith('_')) {
    return { valid: false, error: 'Username boshida nuqta (.) yoki tagchiziq (_) bo‘lishi mumkin emas', clean }
  }

  if (clean.endsWith('.') || clean.endsWith('_')) {
    return { valid: false, error: 'Username oxirida nuqta (.) yoki tagchiziq (_) bo‘lishi mumkin emas', clean }
  }

  if (/[._]{2,}/.test(clean)) {
    return { valid: false, error: 'Ketma-ket nuqta yoki tagchiziq qo‘yish mumkin emas', clean }
  }

  const validPattern = /^[a-z0-9]+([._][a-z0-9]+)*$/
  if (!validPattern.test(clean)) {
    return {
      valid: false,
      error: 'Username faqat lotin harflari, raqamlar, nuqta (.) va tagchiziq (_) dan iborat bo‘lishi mumkin',
      clean,
    }
  }

  const forbiddenWords = [
    'admin', 'administrator', 'root', 'swaply', 'support', 'moderator', 'system', 'official',
    'jalap', 'fahiwa', 'fahisha', 'sik', 'sikiw', 'sikish', 'qoxtak', 'qoxtoq', 'qotoq', 'qotog', 'am', 'itvachcha',
    'dalbayob', 'dalbaeb', 'ahmoq', 'mol', 'chmo', 'xuy', 'pizda', 'blyad', 'suka', 'ebat',
    'fuck', 'bitch', 'porn', 'xxx', 'asshole', 'dick', 'pussy', 'cunt', 'sex', 'nude', 'bastard', 'whore',
  ]

  const normalized = clean.replace(/[._]/g, '')
  for (const word of forbiddenWords) {
    if (clean === word || normalized === word || clean.includes(word)) {
      return { valid: false, error: 'Bu username taqiqlangan yoki nojo‘iz so‘zni o‘z ichiga oladi', clean }
    }
  }

  return { valid: true, clean }
}

export function isUsernameAvailable(username: string, excludeUserId?: number): { available: boolean; error?: string } {
  const check = validateUsernameFormat(username)
  if (!check.valid) {
    return { available: false, error: check.error }
  }

  const db = ensureDbFile()
  const taken = db.users.some((u) => u.username?.toLowerCase() === check.clean && u.id !== excludeUserId)
  if (taken) {
    return { available: false, error: 'Bu username allaqachon band qilingan' }
  }

  return { available: true }
}

// User amallari
export function findUserByEmail(email: string): User | undefined {
  const clean = email.toLowerCase().trim()
  const db = ensureDbFile()
  return db.users.find((u) => u.email.toLowerCase() === clean)
}

export function findUserByUsername(username: string): User | undefined {
  const clean = username.toLowerCase().trim().replace(/^@/, '')
  if (!clean) return undefined
  const db = ensureDbFile()
  return db.users.find((u) => u.username?.toLowerCase() === clean)
}

export function findUserByEmailOrUsername(identifier: string): User | undefined {
  const clean = identifier.toLowerCase().trim().replace(/^@/, '')
  const db = ensureDbFile()
  return db.users.find(
    (u) => u.email.toLowerCase() === clean || u.username?.toLowerCase() === clean
  )
}

export function findUserById(id: number): User | undefined {
  const db = ensureDbFile()
  return db.users.find((u) => u.id === id)
}

export function createUser(data: {
  name: string
  username: string
  email: string
  passwordHash: string
  gender?: 'male' | 'female' | 'other'
  avatar?: string
  bio?: string
}): User {
  const db = ensureDbFile()
  const nextId = db.users.length > 0 ? Math.max(...db.users.map((u) => u.id)) + 1 : 1
  const cleanUsername = data.username.toLowerCase().trim().replace(/^@/, '')

  const settings = getPlatformSettings()
  const newUser: User = {
    id: nextId,
    name: data.name.trim(),
    username: cleanUsername,
    email: data.email.toLowerCase().trim(),
    password: data.passwordHash,
    gender: data.gender || 'other',
    role: cleanUsername === 'amir' ? 'admin' : 'user',
    avatar: data.avatar || '',
    bio: data.bio || '',
    authProvider: 'email',
    coins: settings.signupBonusCoins ?? 5,
    createdAt: new Date().toISOString(),
  }
  db.users.push(newUser)
  writeDbFile(db)
  return newUser
}

export function generateUniqueUsername(rawBase: string): string {
  let clean = (rawBase || '')
    .toLowerCase()
    .trim()
    .replace(/^@/, '')
    .replace(/[^a-z0-9._]+/g, '_')
    .replace(/[._]{2,}/g, '_')
    .replace(/^[._]+|[._]+$/g, '')
    .slice(0, 18)
    .replace(/^[._]+|[._]+$/g, '')

  if (!clean || clean.length < 3) {
    clean = `swaply_${crypto.randomInt(100, 9999)}`
  }

  if (isUsernameAvailable(clean).available) {
    return clean
  }

  for (let i = 1; i <= 50; i++) {
    const suffix = i <= 15 ? String(i) : String(crypto.randomInt(100, 9999))
    const candidate = `${clean.slice(0, Math.max(3, 23 - suffix.length))}_${suffix}`
    if (isUsernameAvailable(candidate).available) {
      return candidate
    }
  }

  return `user_${Date.now().toString(36)}`
}

export function findOrCreateGoogleUser(data: {
  googleId: string
  email: string
  name: string
  avatar?: string
  fallbackPasswordHash: string
}): { user?: User; created?: boolean; error?: string; status?: number } {
  const db = ensureDbFile()
  const cleanGoogleId = data.googleId.trim()
  const cleanEmail = data.email.toLowerCase().trim()

  let user =
    db.users.find((u) => u.googleId && u.googleId === cleanGoogleId) ||
    db.users.find((u) => u.email.toLowerCase() === cleanEmail)

  if (user) {
    if (user.banned) {
      return {
        error: 'Sizning hisobingiz bloklangan. Qo‘llab-quvvatlash xizmatiga murojaat qiling',
        status: 403,
      }
    }
    let changed = false
    if (!user.googleId) {
      user.googleId = cleanGoogleId
      changed = true
    }
    if (!user.avatar && data.avatar) {
      user.avatar = data.avatar
      changed = true
    }
    if (!user.authProvider) {
      user.authProvider = 'google'
      changed = true
    }
    if (changed) writeDbFile(db)
    return { user, created: false }
  }

  const settings = getPlatformSettings()
  if (!settings.allowRegistrations) {
    return { error: 'Hozircha yangi ro‘yxatdan o‘tish vaqtincha yopilgan', status: 403 }
  }

  const emailPrefix = cleanEmail.split('@')[0] || data.name
  const username = generateUniqueUsername(emailPrefix)
  const nextId = db.users.length > 0 ? Math.max(...db.users.map((u) => u.id)) + 1 : 1
  const newUser: User = {
    id: nextId,
    name: (data.name || emailPrefix || 'Google User').trim().slice(0, 60),
    username,
    email: cleanEmail,
    password: data.fallbackPasswordHash,
    gender: 'other',
    role: username === 'amir' ? 'admin' : 'user',
    avatar: data.avatar || '',
    bio: '',
    googleId: cleanGoogleId,
    authProvider: 'google',
    coins: settings.signupBonusCoins ?? 5,
    createdAt: new Date().toISOString(),
  }
  db.users.push(newUser)
  writeDbFile(db)
  return { user: newUser, created: true }
}

export function findOrCreateTelegramUser(data: {
  telegramId: string
  name: string
  username?: string
  avatar?: string
  fallbackPasswordHash: string
}): { user?: User; created?: boolean; error?: string; status?: number } {
  const db = ensureDbFile()
  const cleanTgId = data.telegramId.trim()
  const tgHandle = data.username ? `@${data.username.trim().replace(/^@/, '')}` : ''

  const user = db.users.find((u) => u.telegramId && u.telegramId === cleanTgId)
  if (user) {
    if (user.banned) {
      return {
        error: 'Sizning hisobingiz bloklangan. Qo‘llab-quvvatlash xizmatiga murojaat qiling',
        status: 403,
      }
    }
    let changed = false
    if (tgHandle && !user.telegram) {
      user.telegram = tgHandle
      changed = true
    }
    if (data.avatar && !user.avatar) {
      user.avatar = data.avatar
      changed = true
    }
    if (changed) writeDbFile(db)
    return { user, created: false }
  }

  const settings = getPlatformSettings()
  if (!settings.allowRegistrations) {
    return { error: 'Hozircha yangi ro‘yxatdan o‘tish vaqtincha yopilgan', status: 403 }
  }

  const baseUsername = data.username ? data.username : `tg_${cleanTgId}`
  const username = generateUniqueUsername(baseUsername)
  const syntheticEmail = `tg_${cleanTgId}@telegram.swaply.local`
  const nextId = db.users.length > 0 ? Math.max(...db.users.map((u) => u.id)) + 1 : 1

  const newUser: User = {
    id: nextId,
    name: (data.name || data.username || `Telegram ${cleanTgId}`).trim().slice(0, 60),
    username,
    email: syntheticEmail,
    password: data.fallbackPasswordHash,
    gender: 'other',
    role: username === 'amir' ? 'admin' : 'user',
    avatar: data.avatar || '',
    bio: '',
    telegram: tgHandle || undefined,
    telegramId: cleanTgId,
    authProvider: 'telegram',
    coins: settings.signupBonusCoins ?? 5,
    createdAt: new Date().toISOString(),
  }
  db.users.push(newUser)
  writeDbFile(db)
  return { user: newUser, created: true }
}

export function updateUser(
  id: number,
  updates: Partial<Omit<User, 'id' | 'email' | 'createdAt' | 'role' | 'coins' | 'lastClaimDate'>>
): User | undefined {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === id)
  if (!user) return undefined

  if (updates.name !== undefined) user.name = updates.name.trim()
  if (updates.username !== undefined) {
    user.username = updates.username.toLowerCase().trim().replace(/^@/, '')
  }
  if (updates.gender !== undefined) user.gender = updates.gender
  if (updates.bio !== undefined) user.bio = updates.bio
  if (updates.avatar !== undefined) user.avatar = updates.avatar
  if (updates.password !== undefined) user.password = updates.password
  if (updates.phone !== undefined) user.phone = updates.phone
  if (updates.telegram !== undefined) user.telegram = updates.telegram
  if (updates.whatsapp !== undefined) user.whatsapp = updates.whatsapp
  if (updates.hideExternalContacts !== undefined) {
    user.hideExternalContacts = Boolean(updates.hideExternalContacts)
  }

  // Agar foydalanuvchi ismi, avatari, username yoki jinsi o'zgarsa, takliflarda ham yangilash
  if (updates.name !== undefined || updates.avatar !== undefined || updates.username !== undefined || updates.gender !== undefined) {
    db.offers.forEach((o) => {
      if (o.userId === id) {
        if (updates.name !== undefined) o.name = user.name
        if (updates.avatar !== undefined) o.avatar = user.avatar
        if (updates.username !== undefined) o.username = user.username
        if (updates.gender !== undefined) o.gender = user.gender
      }
    })
  }

  writeDbFile(db)
  return user
}

function pushTransaction(db: DatabaseSchema, tx: CoinTransaction) {
  if (!Array.isArray(db.transactions)) db.transactions = []
  db.transactions.unshift(tx)
  if (db.transactions.length > 500) {
    db.transactions = db.transactions.slice(0, 500)
  }
}

function pushAdminLog(
  db: DatabaseSchema,
  actor: { id: number; username: string; role?: UserRole },
  action: string,
  target: string,
  details?: string
) {
  if (!Array.isArray(db.adminLogs)) db.adminLogs = []
  db.adminLogs.unshift({
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    actorId: actor.id,
    actorUsername: actor.username,
    actorRole: actor.role || 'admin',
    action,
    target,
    details,
    createdAt: new Date().toISOString(),
  })
  if (db.adminLogs.length > 2000) {
    db.adminLogs = db.adminLogs.slice(0, 2000)
  }
}

// Kontakt ochish uchun tanga yechish
export function spendUserCoin(userId: number, amount: number = 1): { success: boolean; coins?: number; error?: string } {
  if (!Number.isInteger(amount) || amount <= 0) {
    return { success: false, error: 'Tanga miqdori noto‘g‘ri' }
  }

  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) {
    return { success: false, error: 'Foydalanuvchi topilmadi' }
  }

  const currentCoins = user.coins || 0
  if (currentCoins < amount) {
    return {
      success: false,
      coins: currentCoins,
      error: `Tangalar yetarli emas. Balansingiz: ${currentCoins} ta tanga. Kontaktni ochish uchun kamida ${amount} ta tanga kerak.`,
    }
  }

  user.coins = currentCoins - amount
  pushTransaction(db, {
    id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId: user.id,
    userName: user.name,
    userUsername: user.username,
    type: 'spend',
    coinsDelta: -amount,
    amountUzs: 0,
    status: 'completed',
    note: 'Kontakt ma’lumotlarini ochish',
    createdAt: new Date().toISOString(),
  })
  writeDbFile(db)
  return { success: true, coins: user.coins }
}

// Taklif kontaktini xavfsiz ochish va avtomatik 2 kishilik shaxsiy chat (lichka) yaratish
export function unlockOfferContact(
  userId: number,
  offerId: string
): {
  success: boolean
  coins?: number
  alreadyUnlocked?: boolean
  conversationId?: string
  targetUserId?: number
  targetUsername?: string
  privacyProtected?: boolean
  contact?: { contact: string; phone?: string; telegram?: string; whatsapp?: string }
  error?: string
} {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return { success: false, error: 'Foydalanuvchi topilmadi' }

  const offer = db.offers.find((o) => o.id === offerId)
  if (!offer) return { success: false, error: 'Taklif topilmadi' }

  if (!Array.isArray(user.unlockedOfferIds)) user.unlockedOfferIds = []

  const targetUser =
    (offer.userId ? db.users.find((u) => u.id === offer.userId) : undefined) ||
    (offer.username
      ? db.users.find((u) => u.username.toLowerCase() === offer.username?.toLowerCase())
      : undefined)

  const isOwner = offer.userId === userId || targetUser?.id === userId
  const alreadyUnlocked = isOwner || user.unlockedOfferIds.includes(offerId)
  const privacyProtected = Boolean(!isOwner && targetUser?.hideExternalContacts)

  const contactPayload = privacyProtected
    ? { contact: 'Faqat Swaply Lichka orqali' }
    : {
        contact: offer.contact || offer.telegram || offer.phone || offer.whatsapp || '',
        phone: offer.phone,
        telegram: offer.telegram,
        whatsapp: offer.whatsapp,
      }

  const ensurePrivateChat = (notifyNew: boolean): string | undefined => {
    if (!targetUser || targetUser.id === userId || targetUser.banned) return undefined
    if (!Array.isArray(db.conversations)) db.conversations = []
    const convId = buildPrivateConversationId(userId, targetUser.id)
    let existing = db.conversations.find((c) => c.id === convId && c.type === 'private')
    if (!existing) {
      const now = new Date().toISOString()
      existing = {
        id: convId,
        type: 'private',
        participants: [userId, targetUser.id].sort((a, b) => a - b),
        lastMessage: '',
        lastMessageAt: now,
        createdAt: now,
      }
      db.conversations.unshift(existing)
      if (notifyNew) {
        pushNotification(db, {
          userId: targetUser.id,
          type: 'system',
          title: 'Yangi shaxsiy chat (lichka)',
          body: `@${user.username} sizning "${offer.canTeach}" taklifingiz orqali shaxsiy chat ochdi.`,
        })
      }
    }
    return existing.id
  }

  if (alreadyUnlocked) {
    const convBefore = db.conversations?.length || 0
    const conversationId = ensurePrivateChat(false)
    if ((db.conversations?.length || 0) !== convBefore) {
      writeDbFile(db)
    }
    return {
      success: true,
      coins: user.coins,
      alreadyUnlocked: true,
      conversationId,
      targetUserId: targetUser?.id,
      targetUsername: targetUser?.username || offer.username,
      privacyProtected,
      contact: contactPayload,
    }
  }

  const currentCoins = user.coins || 0
  if (currentCoins < 1) {
    return {
      success: false,
      coins: currentCoins,
      error: `Tangalar yetarli emas. Balansingiz: ${currentCoins} ta tanga. Lichkani ochish uchun kamida 1 ta tanga kerak.`,
    }
  }

  user.coins = currentCoins - 1
  user.unlockedOfferIds.push(offerId)
  const conversationId = ensurePrivateChat(true)

  pushTransaction(db, {
    id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId: user.id,
    userName: user.name,
    userUsername: user.username,
    type: 'spend',
    coinsDelta: -1,
    amountUzs: 0,
    status: 'completed',
    note: `${offer.name} (@${offer.username || 'user'}) bilan shaxsiy lichka ochish`,
    createdAt: new Date().toISOString(),
  })
  writeDbFile(db)

  return {
    success: true,
    coins: user.coins,
    alreadyUnlocked: false,
    conversationId,
    targetUserId: targetUser?.id,
    targetUsername: targetUser?.username || offer.username,
    privacyProtected,
    contact: contactPayload,
  }
}

// Taklifdagi shaxsiy kontaktlarni begonalardan yashirish (ma'lumot sizib chiqishining oldini olish)
export function sanitizeOfferForViewer(
  offer: OfferItem,
  viewerUser?: Pick<User, 'id' | 'unlockedOfferIds'> | null
): OfferItem {
  const isOwner = Boolean(viewerUser && offer.userId === viewerUser.id)
  const isUnlocked = Boolean(viewerUser?.unlockedOfferIds?.includes(offer.id))
  if (isOwner) {
    return offer
  }
  if (isUnlocked) {
    const db = ensureDbFile()
    const author = offer.userId ? db.users.find((u) => u.id === offer.userId) : undefined
    if (author?.hideExternalContacts) {
      return {
        ...offer,
        contact: 'Faqat Swaply Lichka orqali',
        phone: undefined,
        telegram: undefined,
        whatsapp: undefined,
      }
    }
    return offer
  }
  return {
    ...offer,
    contact: '',
    phone: undefined,
    telegram: undefined,
    whatsapp: undefined,
  }
}

// 6-xonali Email OTP yaratish va tekshirish
function hashOtpCode(email: string, purpose: string, code: string): string {
  const secret = getServerSecret()
  return crypto
    .createHmac('sha256', secret)
    .update(`${email.toLowerCase().trim()}:${purpose}:${code}`)
    .digest('hex')
}

export function createOtpChallenge(email: string, purpose: 'login' | 'register' | 'reset'): string {
  const db = ensureDbFile()
  const cleanEmail = email.toLowerCase().trim()
  const now = Date.now()
  if (!Array.isArray(db.otpChallenges)) db.otpChallenges = []

  // Muddati o'tgan yoki eski OTP larni tozalash
  db.otpChallenges = db.otpChallenges.filter(
    (c) => c.expiresAt > now && !(c.email === cleanEmail && c.purpose === purpose)
  )

  const code = String(crypto.randomInt(100000, 1000000))
  db.otpChallenges.push({
    email: cleanEmail,
    purpose,
    codeHash: hashOtpCode(cleanEmail, purpose, code),
    expiresAt: now + 5 * 60 * 1000, // 5 daqiqa
    attempts: 0,
  })
  writeDbFile(db)
  return code
}

export function verifyOtpChallenge(
  email: string,
  code: string,
  purpose: 'login' | 'register' | 'reset'
): { valid: boolean; error?: string } {
  const db = ensureDbFile()
  const cleanEmail = email.toLowerCase().trim()
  const cleanCode = (code || '').trim()
  if (!/^\d{6}$/.test(cleanCode)) {
    return { valid: false, error: '6 xonali raqamli kodni kiriting' }
  }

  if (!Array.isArray(db.otpChallenges)) {
    return { valid: false, error: 'Tasdiqlash kodi topilmadi yoki muddati tugagan' }
  }

  const idx = db.otpChallenges.findIndex(
    (c) => c.email === cleanEmail && c.purpose === purpose
  )
  if (idx === -1) {
    return { valid: false, error: 'Tasdiqlash kodi topilmadi. Qaytadan kod yuboring' }
  }

  const challenge = db.otpChallenges[idx]
  if (Date.now() > challenge.expiresAt) {
    db.otpChallenges.splice(idx, 1)
    writeDbFile(db)
    return { valid: false, error: 'Kodning amal qilish muddati (5 daqiqa) tugagan. Yangi kod oling' }
  }

  if (challenge.attempts >= 5) {
    db.otpChallenges.splice(idx, 1)
    writeDbFile(db)
    return { valid: false, error: 'Juda ko‘p noto‘g‘ri urinish. Yangi kod so‘rang' }
  }

  const expectedBuf = Buffer.from(challenge.codeHash, 'hex')
  const actualBuf = Buffer.from(hashOtpCode(cleanEmail, purpose, cleanCode), 'hex')
  const match = expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf)

  if (!match) {
    challenge.attempts += 1
    writeDbFile(db)
    return { valid: false, error: `Tasdiqlash kodi noto‘g‘ri (qolgan urinishlar: ${5 - challenge.attempts})` }
  }

  // Bir martalik kod: tasdiqlangandan keyin o'chirish
  db.otpChallenges.splice(idx, 1)
  writeDbFile(db)
  return { valid: true }
}

export function updateUserPassword(userId: number, passwordHash: string): boolean {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return false
  user.password = passwordHash
  writeDbFile(db)
  return true
}

// Promo-kodni tekshirish
export function validatePromoCode(
  rawCode: string,
  packId?: CoinPackId
): { valid: boolean; promo?: PromoCode; bonusCoins: number; error?: string } {
  const clean = (rawCode || '').trim().toUpperCase()
  if (!clean) {
    return { valid: false, bonusCoins: 0, error: 'Promo-kod kiriting' }
  }

  const db = ensureDbFile()
  const promo = (db.promoCodes || []).find((p) => p.code.toUpperCase() === clean)
  if (!promo || !promo.active) {
    return { valid: false, bonusCoins: 0, error: 'Bunday faol promo-kod topilmadi' }
  }
  if (promo.usedCount >= promo.maxUses) {
    return { valid: false, bonusCoins: 0, error: 'Promo-kod limiti tugagan' }
  }

  const pack = packId ? COIN_PACKS.find((p) => p.id === packId) : undefined
  const percentBonus = pack ? Math.round((pack.baseCoins * promo.bonusPercent) / 100) : 0
  const bonusCoins = promo.bonusCoins + percentBonus

  return { valid: true, promo, bonusCoins }
}

// Hamyonni to'ldirish so'rovini yaratish (2-bosqichli to'lov: darhol tanga qo'shmaydi!)
export function createTopUpRequest(data: {
  userId: number
  packId: CoinPackId
  provider: 'payme' | 'click' | 'uzum'
  paymentRef: string
  promoCode?: string
}): { success: boolean; transaction?: CoinTransaction; error?: string } {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === data.userId)
  if (!user) {
    return { success: false, error: 'Foydalanuvchi topilmadi' }
  }

  const pack = COIN_PACKS.find((p) => p.id === data.packId)
  if (!pack) {
    return { success: false, error: 'Noto‘g‘ri tanga paketi tanlandi' }
  }

  const cleanRef = data.paymentRef.trim()
  if (cleanRef.length < 4) {
    return { success: false, error: 'To‘lov cheki raqami yoki telefon/karta oxirgi 4 raqamini kiriting' }
  }

  let promoBonus = 0
  let appliedPromo: string | undefined
  if (data.promoCode && data.promoCode.trim()) {
    const check = validatePromoCode(data.promoCode, pack.id)
    if (!check.valid || !check.promo) {
      return { success: false, error: check.error || 'Promo-kod yaroqsiz' }
    }
    promoBonus = check.bonusCoins
    appliedPromo = check.promo.code
  }

  const totalCoins = pack.totalCoins + promoBonus
  const tx: CoinTransaction = {
    id: `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
    userId: user.id,
    userName: user.name,
    userUsername: user.username,
    type: 'topup',
    packId: pack.id,
    packTitle: pack.title,
    coinsDelta: totalCoins,
    amountUzs: pack.priceUzs,
    provider: data.provider,
    paymentRef: cleanRef.slice(0, 64),
    promoCode: appliedPromo,
    status: 'pending',
    note: `${pack.title} paketi (${pack.baseCoins} + ${pack.bonusCoins + promoBonus} bonus tanga)`,
    createdAt: new Date().toISOString(),
  }

  pushTransaction(db, tx)
  writeDbFile(db)
  return { success: true, transaction: tx }
}

export function reviewTopUpTransaction(
  txId: string,
  decision: 'completed' | 'rejected',
  actor: { id: number; username: string; role?: UserRole }
): { success: boolean; transaction?: CoinTransaction; coins?: number; error?: string } {
  const db = ensureDbFile()
  const tx = (db.transactions || []).find((t) => t.id === txId && t.type === 'topup')
  if (!tx) {
    return { success: false, error: 'To‘lov so‘rovi topilmadi' }
  }
  if (tx.status !== 'pending') {
    return { success: false, error: 'Bu to‘lov so‘rovi allaqachon ko‘rib chiqilgan' }
  }

  const user = db.users.find((u) => u.id === tx.userId)
  if (!user) {
    return { success: false, error: 'Foydalanuvchi topilmadi' }
  }

  tx.status = decision
  tx.reviewedBy = actor.username

  if (decision === 'completed') {
    user.coins = (user.coins || 0) + tx.coinsDelta
    if (tx.promoCode) {
      const promo = (db.promoCodes || []).find((p) => p.code.toUpperCase() === tx.promoCode?.toUpperCase())
      if (promo) promo.usedCount += 1
    }
  }

  pushAdminLog(
    db,
    actor,
    decision === 'completed' ? 'To‘lov tasdiqlandi' : 'To‘lov rad etildi',
    `@${tx.userUsername}`,
    `${tx.id} • ${tx.coinsDelta} ◈ • ${tx.amountUzs.toLocaleString()} UZS`
  )

  pushNotification(db, {
    userId: tx.userId,
    type: 'payment',
    title: decision === 'completed' ? 'Hamyon to‘ldirildi!' : 'To‘lov rad etildi',
    body:
      decision === 'completed'
        ? `Buyurtma #${tx.id} tasdiqlandi: hisobingizga +${tx.coinsDelta} tanga qo‘shildi.`
        : `Buyurtma #${tx.id} rad etildi. Ma’lumotlarni tekshirib qayta yuboring.`,
  })

  writeDbFile(db)
  return { success: true, transaction: tx, coins: user.coins }
}

export function getUserTransactions(userId: number): CoinTransaction[] {
  const db = ensureDbFile()
  return (db.transactions || []).filter((t) => t.userId === userId).slice(0, 20)
}

export function getAllTransactions(): CoinTransaction[] {
  const db = ensureDbFile()
  return db.transactions || []
}

export function getAllPromoCodes(): PromoCode[] {
  const db = ensureDbFile()
  return db.promoCodes || []
}

export function createPromoCode(
  data: { code: string; bonusCoins: number; bonusPercent: number; maxUses: number; description?: string },
  actor: { id: number; username: string; role?: UserRole }
): { success: boolean; promo?: PromoCode; error?: string } {
  const db = ensureDbFile()
  if (!Array.isArray(db.promoCodes)) db.promoCodes = []

  const cleanCode = data.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
  if (cleanCode.length < 3 || cleanCode.length > 20) {
    return { success: false, error: 'Promo-kod 3-20 ta lotin harf/raqamdan iborat bo‘lishi kerak' }
  }
  if (db.promoCodes.some((p) => p.code.toUpperCase() === cleanCode)) {
    return { success: false, error: 'Bu promo-kod allaqachon mavjud' }
  }

  const promo: PromoCode = {
    code: cleanCode,
    bonusCoins: Math.max(0, Math.min(100, Math.floor(data.bonusCoins || 0))),
    bonusPercent: Math.max(0, Math.min(100, Math.floor(data.bonusPercent || 0))),
    maxUses: Math.max(1, Math.min(100000, Math.floor(data.maxUses || 100))),
    usedCount: 0,
    active: true,
    description: data.description?.trim().slice(0, 120) || '',
    createdAt: new Date().toISOString(),
  }

  db.promoCodes.unshift(promo)
  pushAdminLog(db, actor, 'Promo-kod yaratildi', cleanCode, `+${promo.bonusCoins} ◈ / +${promo.bonusPercent}%`)
  writeDbFile(db)
  return { success: true, promo }
}

export function togglePromoCode(
  code: string,
  actor: { id: number; username: string; role?: UserRole }
): PromoCode | null {
  const db = ensureDbFile()
  const promo = (db.promoCodes || []).find((p) => p.code.toUpperCase() === code.toUpperCase())
  if (!promo) return null
  promo.active = !promo.active
  pushAdminLog(db, actor, promo.active ? 'Promo-kod faollashtirildi' : 'Promo-kod to‘xtatildi', promo.code)
  writeDbFile(db)
  return promo
}

export function deletePromoCode(
  code: string,
  actor: { id: number; username: string; role?: UserRole }
): boolean {
  const db = ensureDbFile()
  if (!Array.isArray(db.promoCodes)) return false
  const idx = db.promoCodes.findIndex((p) => p.code.toUpperCase() === code.toUpperCase())
  if (idx === -1) return false
  db.promoCodes.splice(idx, 1)
  pushAdminLog(db, actor, 'Promo-kod o‘chirildi', code.toUpperCase())
  writeDbFile(db)
  return true
}

function indexOffersByUser(offers: OfferItem[]) {
  const byUserId = new Map<number, OfferItem[]>()
  const byUsername = new Map<string, OfferItem[]>()

  for (const offer of offers) {
    if (offer.userId !== undefined) {
      const list = byUserId.get(offer.userId)
      if (list) list.push(offer)
      else byUserId.set(offer.userId, [offer])
    }
    if (offer.username) {
      const key = offer.username.toLowerCase()
      const list = byUsername.get(key)
      if (list) list.push(offer)
      else byUsername.set(key, [offer])
    }
  }

  return (u: User): OfferItem[] => {
    const idOffers = byUserId.get(u.id) || []
    const nameKey = u.username?.toLowerCase()
    const nameOffers = nameKey ? byUsername.get(nameKey) || [] : []
    if (nameOffers.length === 0) return idOffers
    if (idOffers.length === 0) return nameOffers
    const seen = new Set(idOffers.map((o) => o.id))
    const merged = [...idOffers]
    for (const o of nameOffers) {
      if (!seen.has(o.id)) merged.push(o)
    }
    return merged
  }
}

function indexReviewsSummary(reviews: UserReview[]) {
  const byUserId = new Map<number, { sum: number; count: number }>()
  const byUsername = new Map<string, { sum: number; count: number }>()

  for (const r of reviews) {
    if (r.targetUserId !== undefined) {
      const curr = byUserId.get(r.targetUserId) || { sum: 0, count: 0 }
      curr.sum += r.rating
      curr.count += 1
      byUserId.set(r.targetUserId, curr)
    }
    if (r.targetUsername) {
      const key = r.targetUsername.toLowerCase()
      const curr = byUsername.get(key) || { sum: 0, count: 0 }
      curr.sum += r.rating
      curr.count += 1
      byUsername.set(key, curr)
    }
  }

  return (userId?: number, username?: string, fallbackRating = '5.0') => {
    const stat =
      (userId !== undefined ? byUserId.get(userId) : undefined) ||
      (username ? byUsername.get(username.toLowerCase()) : undefined)
    if (!stat || stat.count === 0) {
      return { rating: fallbackRating, reviewsCount: 0 }
    }
    return {
      rating: (stat.sum / stat.count).toFixed(1),
      reviewsCount: stat.count,
    }
  }
}

// Barcha ommaviy foydalanuvchilar
export function getAllPublicUsers(): PublicUser[] {
  return getOrSetCache('users:public', 20_000, () => {
    const db = ensureDbFile()
    const getUserOffers = indexOffersByUser(db.offers)
    const getReviewStat = indexReviewsSummary(db.reviews || [])

    return db.users
      .filter((u) => !u.banned)
      .map((u) => {
        const userOffers = getUserOffers(u)
        const skillsTeach = userOffers.map((o) => o.canTeach).filter(Boolean)
        const skillsLearn = userOffers.map((o) => o.wantsToLearn).filter(Boolean)
        const location = userOffers.find((o) => o.location)?.location || 'Toshkent'
        const rev = getReviewStat(u.id, u.username, '5.0')

        return {
          id: u.id,
          name: u.name,
          username: u.username || `user_${u.id}`,
          avatar: u.avatar || '',
          bio: u.bio || '',
          gender: u.gender,
          role: u.role,
          rating: rev.rating,
          reviewsCount: rev.reviewsCount,
          verified: Boolean(u.verified || u.role === 'admin' || u.role === 'supporter'),
          offersCount: userOffers.length,
          skillsTeach,
          skillsLearn,
          location,
          createdAt: u.createdAt,
        }
      })
  })
}

// Foydalanuvchilarni username va ism orqali qidirish (Header va Search uchun)
export function searchUsers(query: string, genderFilter?: string): PublicUser[] {
  const clean = query.toLowerCase().trim().replace(/^@/, '')
  let all = getAllPublicUsers()

  if (genderFilter && genderFilter !== 'all') {
    all = all.filter((u) => u.gender === genderFilter)
  }

  if (!clean) return all

  return all.filter((u) => {
    const nameMatch = u.name.toLowerCase().includes(clean)
    const usernameMatch = u.username.toLowerCase().includes(clean)
    const bioMatch = u.bio.toLowerCase().includes(clean)
    const teachMatch = u.skillsTeach.some((s) => s.toLowerCase().includes(clean))
    const learnMatch = u.skillsLearn.some((s) => s.toLowerCase().includes(clean))
    return nameMatch || usernameMatch || bioMatch || teachMatch || learnMatch
  })
}

// Offer amallari
export function getAllOffers(
  genderFilter?: string,
  locationFilter?: string,
  categoryFilter?: string,
  viewerUserId?: number
): OfferItem[] {
  const db = ensureDbFile()
  const bannedUserIds = new Set(db.users.filter((u) => u.banned).map((u) => u.id))
  const getReviewStat = indexReviewsSummary(db.reviews || [])
  let offers = db.offers
    .filter((o) => {
      if (o.userId && bannedUserIds.has(o.userId)) return false
      if (o.paused && o.userId !== viewerUserId) return false
      return true
    })
    .map((o) => {
      const rev = getReviewStat(o.userId, o.username, o.rating || '5.0')
      return {
        ...o,
        rating: rev.reviewsCount > 0 ? rev.rating : o.rating || '5.0',
        reviewsCount: rev.reviewsCount,
      }
    })

  if (genderFilter && genderFilter !== 'all') {
    offers = offers.filter((o) => o.gender === genderFilter)
  }

  if (locationFilter && locationFilter !== 'all') {
    const loc = locationFilter.toLowerCase()
    offers = offers.filter((o) => o.location?.toLowerCase().includes(loc))
  }

  if (categoryFilter && categoryFilter !== 'all') {
    offers = offers.filter((o) => o.category === categoryFilter)
  }

  return offers
}

export type PaginatedOffersParams = {
  page?: number
  limit?: number
  category?: string
  gender?: string
  location?: string
  search?: string
  userId?: number
  viewerUserId?: number
  favoriteOfferIds?: string[]
  sort?: 'newest' | 'rating' | 'verified'
}

export type PaginatedOffersResult = {
  offers: OfferItem[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
}

export function getOffersPaginated(params: PaginatedOffersParams = {}): PaginatedOffersResult {
  const page = Math.max(1, Math.floor(params.page || 1))
  const limit = Math.max(1, Math.min(50, Math.floor(params.limit || 9)))
  const offset = (page - 1) * limit
  const sort = params.sort || 'newest'
  const category = params.category && params.category !== 'all' ? params.category.trim() : ''
  const gender = params.gender && params.gender !== 'all' ? params.gender.trim() : ''
  const location = params.location && params.location !== 'all' ? params.location.trim().toLowerCase() : ''
  const search = params.search ? params.search.trim().toLowerCase() : ''
  const favIds = params.favoriteOfferIds

  const canUseCache = !params.viewerUserId && !params.userId && !favIds
  const cacheKey = canUseCache
    ? `offers:page:${page}:${limit}:${sort}:${category}:${gender}:${location}:${search}`
    : ''

  const runQuery = (): PaginatedOffersResult => {
    const db = ensureDbFile()
    const getReviewStat = indexReviewsSummary(db.reviews || [])

    const conditions: string[] = [
      '(user_id IS NULL OR user_id NOT IN (SELECT id FROM users WHERE banned = 1))',
    ]
    const sqlParams: Array<string | number> = []

    if (params.viewerUserId) {
      conditions.push('(paused = 0 OR user_id = ?)')
      sqlParams.push(params.viewerUserId)
    } else {
      conditions.push('paused = 0')
    }

    if (params.userId) {
      conditions.push('user_id = ?')
      sqlParams.push(params.userId)
    }

    if (favIds) {
      if (favIds.length === 0) {
        return {
          offers: [],
          pagination: { page, limit, total: 0, totalPages: 1, hasNext: false, hasPrev: page > 1 },
        }
      }
      conditions.push(`id IN (${favIds.map(() => '?').join(', ')})`)
      sqlParams.push(...favIds)
    }

    if (gender) {
      conditions.push('gender = ?')
      sqlParams.push(gender)
    }

    if (category) {
      conditions.push('category = ?')
      sqlParams.push(category)
    }

    if (location) {
      conditions.push('LOWER(location) LIKE ?')
      sqlParams.push(`%${location}%`)
    }

    if (search) {
      const pat = `%${search}%`
      conditions.push(
        '(LOWER(name) LIKE ? OR LOWER(username) LIKE ? OR LOWER(can_teach) LIKE ? OR LOWER(wants_to_learn) LIKE ? OR LOWER(category) LIKE ? OR LOWER(description) LIKE ? OR LOWER(location) LIKE ?)'
      )
      sqlParams.push(pat, pat, pat, pat, pat, pat, pat)
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    let orderBy = 'ORDER BY created_at DESC'
    if (sort === 'rating') {
      orderBy = 'ORDER BY CAST(rating AS REAL) DESC, created_at DESC'
    } else if (sort === 'verified') {
      orderBy = 'ORDER BY verified DESC, created_at DESC'
    }

    const total = Number(
      sqlScalar<number>(`SELECT COUNT(*) AS cnt FROM offers ${whereClause}`, sqlParams) || 0
    )
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const safePage = Math.min(page, totalPages)
    const safeOffset = (safePage - 1) * limit

    const rows = sqlAll<Record<string, unknown>>(
      `SELECT * FROM offers ${whereClause} ${orderBy} LIMIT ? OFFSET ?`,
      [...sqlParams, limit, safeOffset]
    )

    const offers: OfferItem[] = rows.map((r) => {
      const item: OfferItem = {
        id: String(r.id),
        userId: r.user_id !== null && r.user_id !== undefined ? Number(r.user_id) : undefined,
        name: String(r.name || ''),
        username: r.username ? String(r.username) : undefined,
        avatar: String(r.avatar || ''),
        language: (r.language as OfferItem['language']) || 'UZ',
        rating: String(r.rating || '5.0'),
        reviewsCount: r.reviews_count !== null && r.reviews_count !== undefined ? Number(r.reviews_count) : undefined,
        verified: Boolean(r.verified),
        canTeach: String(r.can_teach || ''),
        wantsToLearn: String(r.wants_to_learn || ''),
        category: String(r.category || ''),
        description: String(r.description || ''),
        location: r.location ? String(r.location) : 'Toshkent',
        gender: (r.gender as OfferItem['gender']) || 'other',
        contact: String(r.contact || ''),
        phone: r.phone ? String(r.phone) : undefined,
        telegram: r.telegram ? String(r.telegram) : undefined,
        whatsapp: r.whatsapp ? String(r.whatsapp) : undefined,
        paused: Boolean(r.paused),
        createdAt: String(r.created_at || new Date().toISOString()),
        updatedAt: r.updated_at ? String(r.updated_at) : undefined,
      }
      const rev = getReviewStat(item.userId, item.username, item.rating || '5.0')
      return {
        ...item,
        rating: rev.reviewsCount > 0 ? rev.rating : item.rating || '5.0',
        reviewsCount: rev.reviewsCount,
      }
    })

    return {
      offers,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
        hasNext: safePage < totalPages,
        hasPrev: safePage > 1,
      },
    }
  }

  return canUseCache ? getOrSetCache(cacheKey, 15_000, runQuery) : runQuery()
}

export function getOfferById(offerId: string): OfferItem | undefined {
  const db = ensureDbFile()
  const bannedUserIds = new Set(db.users.filter((u) => u.banned).map((u) => u.id))
  const getReviewStat = indexReviewsSummary(db.reviews || [])
  const offer = db.offers.find((o) => o.id === offerId && !(o.userId && bannedUserIds.has(o.userId)))
  if (!offer) return undefined
  const rev = getReviewStat(offer.userId, offer.username, offer.rating || '5.0')
  return {
    ...offer,
    rating: rev.reviewsCount > 0 ? rev.rating : offer.rating || '5.0',
    reviewsCount: rev.reviewsCount,
  }
}

export function getPublicUserByUsername(username: string): PublicUser | undefined {
  const clean = username.toLowerCase().trim().replace(/^@/, '')
  if (!clean) return undefined
  return getAllPublicUsers().find((u) => u.username.toLowerCase() === clean)
}

export function getPlatformPublicStats() {
  return getOrSetCache('stats:public', 15_000, () => {
    const db = ensureDbFile()
    const activeUsers = (db.users || []).filter((u) => !u.banned).length
    const bannedIds = new Set((db.users || []).filter((u) => u.banned).map((u) => u.id))
    const activeOffers = (db.offers || []).filter((o) => !o.paused && !(o.userId && bannedIds.has(o.userId))).length
    const completedSwaps = (db.swaps || []).filter((s) => s.status === 'completed').length
    return {
      totalMembers: activeUsers,
      activeOffers,
      completedSwaps,
    }
  })
}

export function createOffer(data: Omit<OfferItem, 'id' | 'createdAt'>): OfferItem {
  const db = ensureDbFile()
  const newOffer: OfferItem = {
    ...data,
    location: data.location?.trim() || 'Toshkent',
    gender: data.gender || 'other',
    paused: false,
    id: `offer-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    createdAt: new Date().toISOString(),
  }
  db.offers.unshift(newOffer)
  writeDbFile(db)
  return newOffer
}

export function updateOffer(
  offerId: string,
  userId: number,
  updates: Partial<
    Pick<
      OfferItem,
      | 'canTeach'
      | 'wantsToLearn'
      | 'category'
      | 'description'
      | 'location'
      | 'gender'
      | 'phone'
      | 'telegram'
      | 'whatsapp'
      | 'contact'
      | 'language'
      | 'paused'
    >
  >,
  isStaff = false
): { success: boolean; offer?: OfferItem; error?: string } {
  const db = ensureDbFile()
  const offer = db.offers.find((o) => o.id === offerId)
  if (!offer) return { success: false, error: 'Taklif topilmadi' }
  if (offer.userId !== userId && !isStaff) {
    return { success: false, error: 'Ushbu taklifni tahrirlash huquqingiz yo‘q' }
  }

  if (updates.canTeach !== undefined) offer.canTeach = updates.canTeach.trim()
  if (updates.wantsToLearn !== undefined) offer.wantsToLearn = updates.wantsToLearn.trim()
  if (updates.category !== undefined) offer.category = updates.category.trim()
  if (updates.description !== undefined) offer.description = updates.description.trim()
  if (updates.location !== undefined) offer.location = updates.location.trim() || 'Toshkent'
  if (updates.gender !== undefined) offer.gender = updates.gender
  if (updates.language !== undefined) offer.language = updates.language
  if (updates.phone !== undefined) offer.phone = updates.phone || undefined
  if (updates.telegram !== undefined) offer.telegram = updates.telegram || undefined
  if (updates.whatsapp !== undefined) offer.whatsapp = updates.whatsapp || undefined
  if (updates.contact !== undefined) offer.contact = updates.contact
  if (updates.paused !== undefined) offer.paused = Boolean(updates.paused)
  offer.updatedAt = new Date().toISOString()

  writeDbFile(db)
  return { success: true, offer }
}

export function deleteOffer(offerId: string, userId: number, isAdmin = false): boolean {
  const db = ensureDbFile()
  const index = db.offers.findIndex(
    (o) => o.id === offerId && (o.userId === userId || isAdmin)
  )
  if (index === -1) return false
  db.offers.splice(index, 1)
  writeDbFile(db)
  return true
}

export function toggleUserFavorite(userId: number, offerId: string): { success: boolean; favorites: string[]; added: boolean } {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return { success: false, favorites: [], added: false }
  if (!Array.isArray(user.favoriteOfferIds)) user.favoriteOfferIds = []

  const exists = user.favoriteOfferIds.includes(offerId)
  // Mavjud bo'lmagan taklifni sevimlilarga qo'shib bo'lmaydi (olib tashlashga ruxsat bor)
  if (!exists && !db.offers.some((o) => o.id === offerId)) {
    return { success: false, favorites: user.favoriteOfferIds, added: false }
  }
  if (exists) {
    user.favoriteOfferIds = user.favoriteOfferIds.filter((id) => id !== offerId)
  } else {
    user.favoriteOfferIds.unshift(offerId)
    if (user.favoriteOfferIds.length > 200) {
      user.favoriteOfferIds = user.favoriteOfferIds.slice(0, 200)
    }
  }
  writeDbFile(db)
  return { success: true, favorites: user.favoriteOfferIds, added: !exists }
}

export function syncUserFavorites(userId: number, offerIds: string[]): string[] {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return []
  const validOfferIds = new Set(db.offers.map((o) => o.id))
  const existing = Array.isArray(user.favoriteOfferIds) ? user.favoriteOfferIds : []
  const merged = Array.from(new Set([...existing, ...offerIds])).filter((id) => validOfferIds.has(id)).slice(0, 200)
  user.favoriteOfferIds = merged
  writeDbFile(db)
  return merged
}

export function claimDailyReward(userId: number): { success: boolean; coins?: number; error?: string; alreadyClaimed?: boolean } {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return { success: false, error: 'Foydalanuvchi topilmadi' }

  const today = getTodayTashkent()
  if (user.lastClaimDate === today) {
    return { success: false, error: 'Siz bugungi bonus tangani olgansiz. Ertaga yana kiring!', alreadyClaimed: true }
  }

  const dailyReward = Math.max(1, getPlatformSettings().dailyClaimCoins || 1)
  user.coins = (user.coins || 0) + dailyReward
  user.lastClaimDate = today
  pushTransaction(db, {
    id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId: user.id,
    userName: user.name,
    userUsername: user.username,
    type: 'daily_bonus',
    coinsDelta: dailyReward,
    amountUzs: 0,
    status: 'completed',
    note: 'Kunlik bepul bonus',
    createdAt: new Date().toISOString(),
  })
  writeDbFile(db)

  return { success: true, coins: user.coins }
}

// ---------------- SHIKOYATLAR (REPORTS) TIZIMI ----------------
export function createReport(data: {
  reporterId?: number
  reporterName?: string
  reporterUsername?: string
  targetType: 'offer' | 'user' | 'platform'
  targetId?: string
  targetName?: string
  targetUsername?: string
  reason: 'spam' | 'scam' | 'offensive' | 'fake' | 'other'
  reasonTitle: string
  description: string
}): ReportItem {
  const db = ensureDbFile()
  if (!Array.isArray(db.reports)) db.reports = []

  const newReport: ReportItem = {
    ...data,
    id: `rep-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    status: 'pending',
    createdAt: new Date().toISOString(),
  }

  db.reports.unshift(newReport)
  writeDbFile(db)
  return newReport
}

export function getAllReports(): ReportItem[] {
  const db = ensureDbFile()
  return db.reports || []
}

export function updateReportStatus(
  reportId: string,
  status: 'pending' | 'reviewed' | 'resolved',
  actor?: { id: number; username: string; role?: UserRole },
  resolutionNote?: string
): boolean {
  const db = ensureDbFile()
  if (!Array.isArray(db.reports)) return false
  const rep = db.reports.find((r) => r.id === reportId)
  if (!rep) return false
  rep.status = status
  if (resolutionNote !== undefined) {
    rep.resolutionNote = resolutionNote.trim().slice(0, 500)
  }
  if (actor) {
    pushAdminLog(
      db,
      actor,
      'Shikoyat holati o‘zgartirildi',
      rep.id,
      resolutionNote ? `Status: ${status} (${resolutionNote.trim().slice(0, 60)})` : `Status: ${status}`
    )
  }
  writeDbFile(db)
  return true
}

export function getPlatformSettings(): PlatformSettings {
  return getOrSetCache('settings:platform', 30_000, () => {
    const row = sqlOne<Record<string, unknown>>('SELECT * FROM platform_settings WHERE id = 1')
    if (!row) return { ...DEFAULT_PLATFORM_SETTINGS }
    return {
      announcementEnabled: Boolean(row.announcement_enabled),
      announcementText: String(row.announcement_text || ''),
      maintenanceMode: Boolean(row.maintenance_mode),
      signupBonusCoins: Number(row.signup_bonus_coins ?? 5),
      dailyClaimCoins: Number(row.daily_claim_coins ?? 1),
      allowRegistrations: row.allow_registrations !== 0,
      updatedAt: String(row.updated_at || new Date().toISOString()),
    }
  })
}

export function savePlatformSettings(
  updates: Partial<Omit<PlatformSettings, 'updatedAt'>>,
  actor: { id: number; username: string; role?: UserRole }
): PlatformSettings {
  const current = getPlatformSettings()
  const next: PlatformSettings = {
    announcementEnabled:
      updates.announcementEnabled !== undefined
        ? Boolean(updates.announcementEnabled)
        : current.announcementEnabled,
    announcementText:
      updates.announcementText !== undefined
        ? String(updates.announcementText).trim().slice(0, 240)
        : current.announcementText,
    maintenanceMode:
      updates.maintenanceMode !== undefined ? Boolean(updates.maintenanceMode) : current.maintenanceMode,
    signupBonusCoins:
      updates.signupBonusCoins !== undefined
        ? Math.max(0, Math.min(100, Math.floor(updates.signupBonusCoins)))
        : current.signupBonusCoins,
    dailyClaimCoins:
      updates.dailyClaimCoins !== undefined
        ? Math.max(1, Math.min(20, Math.floor(updates.dailyClaimCoins)))
        : current.dailyClaimCoins,
    allowRegistrations:
      updates.allowRegistrations !== undefined
        ? Boolean(updates.allowRegistrations)
        : current.allowRegistrations,
    updatedAt: new Date().toISOString(),
  }

  sqlExec(
    `INSERT OR REPLACE INTO platform_settings (id, announcement_enabled, announcement_text, maintenance_mode, signup_bonus_coins, daily_claim_coins, allow_registrations, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
    [
      next.announcementEnabled ? 1 : 0,
      next.announcementText,
      next.maintenanceMode ? 1 : 0,
      next.signupBonusCoins,
      next.dailyClaimCoins,
      next.allowRegistrations ? 1 : 0,
      next.updatedAt,
    ]
  )
  persistSqlDb()
  const db = ensureDbFile()
  pushAdminLog(
    db,
    actor,
    'Platforma sozlamalari yangilandi',
    'platform_settings',
    `E'lon: ${next.announcementEnabled ? 'ON' : 'OFF'}, Kunlik bonus: ${next.dailyClaimCoins}`
  )
  writeDbFile(db)
  invalidateCachePrefix('settings:')
  return next
}

export function adminBroadcastNotification(
  data: { title: string; body: string },
  actor: { id: number; username: string; role?: UserRole }
): number {
  const db = ensureDbFile()
  const activeUsers = (db.users || []).filter((u) => !u.banned)
  for (const user of activeUsers) {
    pushNotification(db, {
      userId: user.id,
      type: 'system',
      title: data.title.trim().slice(0, 120),
      body: data.body.trim().slice(0, 400),
    })
  }
  pushAdminLog(
    db,
    actor,
    'Ommaviy bildirishnoma yuborildi',
    `${activeUsers.length} ta a'zo`,
    data.title.trim().slice(0, 80)
  )
  writeDbFile(db)
  return activeUsers.length
}

export function adminUpdateSwapStatus(
  swapId: string,
  status: SwapRequest['status'],
  actor: { id: number; username: string; role?: UserRole }
): boolean {
  const db = ensureDbFile()
  const swap = (db.swaps || []).find((s) => s.id === swapId)
  if (!swap) return false
  swap.status = status
  swap.updatedAt = new Date().toISOString()
  pushAdminLog(
    db,
    actor,
    'Almashuv holati o‘zgartirildi',
    `${swap.senderUsername} ↔ ${swap.receiverUsername}`,
    `Status: ${status}`
  )
  pushNotification(db, {
    userId: swap.senderId,
    type: 'swap_update',
    title: 'Almashuv holati moderator tomonidan yangilandi',
    body: `"${swap.offerCanTeach}" almashuvi holati: ${status}`,
  })
  if (swap.receiverId) {
    pushNotification(db, {
      userId: swap.receiverId,
      type: 'swap_update',
      title: 'Almashuv holati moderator tomonidan yangilandi',
      body: `"${swap.offerCanTeach}" almashuvi holati: ${status}`,
    })
  }
  writeDbFile(db)
  return true
}

export function getSystemDiagnostics() {
  return {
    storage: getSqlStorageMetrics(),
    cache: getCacheStats(),
    uptimeSec: Math.round(process.uptime()),
    nodeVersion: process.version,
    memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
  }
}

export function clearServerCacheByAdmin(actor: { id: number; username: string; role?: UserRole }): number {
  const cleared = clearAllCache()
  const db = ensureDbFile()
  pushAdminLog(db, actor, 'Server keshi tozalandi', 'cache', `${cleared} ta yozuv o‘chirildi`)
  writeDbFile(db)
  return cleared
}

// ---------------- ADMIN DASHBOARD & ANALYTICS ----------------
export function getAdminStats() {
  return getOrSetCache('admin:stats', 15_000, () => {
    const db = ensureDbFile()
    const users = db.users || []
    const offers = db.offers || []
    const reports = db.reports || []
    const transactions = db.transactions || []
    const swaps = db.swaps || []
    const reviews = db.reviews || []
    const chatMessages = db.chatMessages || []

    let maleCount = 0
    let femaleCount = 0
    let otherCount = 0
    let adminsCount = 0
    let supportersCount = 0
    let bannedCount = 0

    for (const u of users) {
      if (u.gender === 'male') maleCount++
      else if (u.gender === 'female') femaleCount++
      else otherCount++

      if (u.role === 'admin') adminsCount++
      else if (u.role === 'supporter') supportersCount++
      if (u.banned) bannedCount++
    }

    let pendingReports = 0
    for (const r of reports) {
      if (r.status === 'pending') pendingReports++
    }

    let pendingTopups = 0
    let totalRevenueUzs = 0
    for (const tx of transactions) {
      if (tx.type === 'topup') {
        if (tx.status === 'pending') pendingTopups++
        if (tx.status === 'completed') totalRevenueUzs += tx.amountUzs || 0
      }
    }

    const completedSwaps = swaps.filter((s) => s.status === 'completed').length

    // Build last 7 days activity series
    const dayBuckets: Array<{ date: string; label: string; users: number; offers: number; swaps: number }> = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000)
      const iso = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(d)
      const label = iso.slice(5)
      dayBuckets.push({
        date: iso,
        label,
        users: users.filter((u) => (u.createdAt || '').startsWith(iso)).length,
        offers: offers.filter((o) => (o.createdAt || '').startsWith(iso)).length,
        swaps: swaps.filter((s) => (s.createdAt || '').startsWith(iso)).length,
      })
    }

    return {
      totalUsers: users.length,
      totalOffers: offers.length,
      totalReports: reports.length,
      pendingReports,
      pendingTopups,
      totalRevenueUzs,
      totalSwaps: swaps.length,
      completedSwaps,
      totalReviews: reviews.length,
      totalChatMessages: chatMessages.length,
      adminsCount,
      supportersCount,
      bannedCount,
      genderStats: {
        male: maleCount,
        female: femaleCount,
        other: otherCount,
      },
      activity7d: dayBuckets,
    }
  })
}

export function getAllSwapsForAdmin(): SwapRequest[] {
  const db = ensureDbFile()
  return (db.swaps || []).slice(0, 200)
}

export function getAllReviewsForAdmin(): UserReview[] {
  const db = ensureDbFile()
  return (db.reviews || []).slice(0, 200)
}

export function getCommunityMessagesForAdmin(): ChatMessage[] {
  const db = ensureDbFile()
  return (db.chatMessages || [])
    .filter((m) => m.conversationId === COMMUNITY_CONVERSATION_ID)
    .slice(-100)
    .reverse()
}

export function adminDeleteReview(
  reviewId: string,
  actor: { id: number; username: string; role?: UserRole }
): boolean {
  const db = ensureDbFile()
  if (!Array.isArray(db.reviews)) return false
  const idx = db.reviews.findIndex((r) => r.id === reviewId)
  if (idx === -1) return false
  const [removed] = db.reviews.splice(idx, 1)
  pushAdminLog(
    db,
    actor,
    'Sharh o‘chirildi',
    `@${removed.targetUsername}`,
    `Muallif: @${removed.reviewerUsername} (${removed.rating} ★)`
  )
  writeDbFile(db)
  return true
}

export function adminDeleteChatMessage(
  messageId: string,
  actor: { id: number; username: string; role?: UserRole }
): boolean {
  const db = ensureDbFile()
  if (!Array.isArray(db.chatMessages)) return false
  const idx = db.chatMessages.findIndex((m) => m.id === messageId)
  if (idx === -1) return false
  const [removed] = db.chatMessages.splice(idx, 1)
  pushAdminLog(
    db,
    actor,
    'Chat xabari o‘chirildi',
    `@${removed.senderUsername}`,
    removed.text.slice(0, 60)
  )
  writeDbFile(db)
  try {
    broadcastAll({
      type: 'message_deleted',
      conversationId: removed.conversationId,
      messageId: removed.id,
    })
  } catch {}
  return true
}

export function adminBulkDeleteOffers(
  offerIds: string[],
  actor: { id: number; username: string; role?: UserRole }
): number {
  const db = ensureDbFile()
  const targetSet = new Set(offerIds)
  const before = db.offers.length
  db.offers = db.offers.filter((o) => !targetSet.has(o.id))
  const removedCount = before - db.offers.length
  if (removedCount > 0) {
    pushAdminLog(db, actor, 'Ommaviy taklif o‘chirish', `${removedCount} ta taklif`)
    writeDbFile(db)
  }
  return removedCount
}

export function adminBulkSetBanned(
  userIds: number[],
  banned: boolean,
  actor: { id: number; username: string; role?: UserRole }
): number {
  const db = ensureDbFile()
  const targetSet = new Set(userIds)
  let changed = 0
  for (const u of db.users) {
    if (targetSet.has(u.id) && u.id !== actor.id && u.username !== 'amir' && Boolean(u.banned) !== banned) {
      u.banned = banned
      if (!banned) {
        u.banReason = undefined
        u.bannedUntil = undefined
      }
      changed++
    }
  }
  if (changed > 0) {
    pushAdminLog(
      db,
      actor,
      banned ? 'Ommaviy bloklash' : 'Ommaviy blokdan chiqarish',
      `${changed} ta foydalanuvchi`
    )
    writeDbFile(db)
  }
  return changed
}

export function getAdminUsersList(searchQuery?: string) {
  const db = ensureDbFile()
  const clean = (searchQuery || '').toLowerCase().trim().replace(/^@/, '')
  const getUserOffers = indexOffersByUser(db.offers)

  const reports = db.reports || []
  const reportCountsByTargetId = new Map<string, number>()
  const reportCountsByUsername = new Map<string, number>()
  for (const r of reports) {
    if (r.targetId) {
      reportCountsByTargetId.set(r.targetId, (reportCountsByTargetId.get(r.targetId) || 0) + 1)
    }
    if (r.targetUsername) {
      const key = r.targetUsername.toLowerCase()
      reportCountsByUsername.set(key, (reportCountsByUsername.get(key) || 0) + 1)
    }
  }

  return db.users
    .filter((u) => {
      if (!clean) return true
      return (
        u.name.toLowerCase().includes(clean) ||
        u.username.toLowerCase().includes(clean) ||
        u.email.toLowerCase().includes(clean)
      )
    })
    .map((u) => {
      const userOffers = getUserOffers(u)
      const reportsCount =
        (reportCountsByTargetId.get(String(u.id)) || 0) +
        (u.username ? reportCountsByUsername.get(u.username.toLowerCase()) || 0 : 0)

      return {
        id: u.id,
        name: u.name,
        username: u.username,
        email: u.email,
        avatar: u.avatar,
        bio: u.bio,
        gender: u.gender,
        role: u.role || 'user',
        verified: Boolean(u.verified || u.role === 'admin' || u.role === 'supporter'),
        banned: Boolean(u.banned),
        coins: u.coins,
        phone: u.phone,
        telegram: u.telegram,
        whatsapp: u.whatsapp,
        authProvider: u.authProvider || 'email',
        banReason: u.banReason,
        bannedUntil: u.bannedUntil,
        adminNote: u.adminNote,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        offers: userOffers,
        offersCount: userOffers.length,
        reportsCount,
      }
    })
}

export function createUserByAdmin(
  data: {
    name: string
    username: string
    email: string
    passwordHash: string
    role: UserRole
    gender?: 'male' | 'female' | 'other'
    coins?: number
  },
  actor: { id: number; username: string; role?: UserRole }
): { success: boolean; user?: User; error?: string } {
  const db = ensureDbFile()
  const cleanUsername = data.username.toLowerCase().trim().replace(/^@/, '')
  const cleanEmail = data.email.toLowerCase().trim()

  if (!/^[a-z0-9._]{3,24}$/.test(cleanUsername)) {
    return { success: false, error: 'Username 3-24 ta lotin harf/raqam/._ dan iborat bo‘lishi kerak' }
  }
  if (db.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
    return { success: false, error: 'Bu username allaqachon band' }
  }
  if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return { success: false, error: 'Bu email allaqachon ro‘yxatdan o‘tgan' }
  }

  const nextId = db.users.length > 0 ? Math.max(...db.users.map((u) => u.id)) + 1 : 1
  const newUser: User = {
    id: nextId,
    name: data.name.trim(),
    username: cleanUsername,
    email: cleanEmail,
    password: data.passwordHash,
    gender: data.gender || 'other',
    role: data.role,
    verified: data.role === 'admin' || data.role === 'supporter',
    banned: false,
    avatar: '',
    bio: data.role === 'supporter' ? 'Swaply qo‘llab-quvvatlash xizmati' : '',
    coins: Math.max(0, Math.min(10000, Math.floor(data.coins ?? 5))),
    createdAt: new Date().toISOString(),
  }

  db.users.push(newUser)
  pushAdminLog(db, actor, 'Yangi foydalanuvchi/xodim qo‘shildi', `@${cleanUsername}`, `Rol: ${data.role}`)
  writeDbFile(db)
  return { success: true, user: newUser }
}

export function updateUserRole(
  userId: number,
  role: UserRole,
  actor: { id: number; username: string; role?: UserRole }
): { success: boolean; error?: string } {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return { success: false, error: 'Foydalanuvchi topilmadi' }
  if (user.username === 'amir' && role !== 'admin') {
    return { success: false, error: 'Bosh admin (@amir) rolini pasaytirib bo‘lmaydi' }
  }
  user.role = role
  if (role === 'admin' || role === 'supporter') user.verified = true
  pushAdminLog(db, actor, 'Foydalanuvchi roli o‘zgartirildi', `@${user.username}`, `Yangi rol: ${role}`)
  writeDbFile(db)
  return { success: true }
}

export function toggleUserVerified(
  userId: number,
  actor: { id: number; username: string; role?: UserRole }
): { success: boolean; verified?: boolean; error?: string } {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return { success: false, error: 'Foydalanuvchi topilmadi' }
  user.verified = !user.verified
  db.offers.forEach((o) => {
    if (o.userId === userId) o.verified = user.verified
  })
  pushAdminLog(
    db,
    actor,
    user.verified ? 'Foydalanuvchi tasdiqlandi' : 'Tasdiqlash bekor qilindi',
    `@${user.username}`
  )
  writeDbFile(db)
  return { success: true, verified: user.verified }
}

export function toggleUserBanned(
  userId: number,
  actor: { id: number; username: string; role?: UserRole }
): { success: boolean; banned?: boolean; error?: string } {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return { success: false, error: 'Foydalanuvchi topilmadi' }
  if (user.username === 'amir' || user.id === actor.id) {
    return { success: false, error: 'O‘zingizni yoki bosh adminni bloklab bo‘lmaydi' }
  }
  user.banned = !user.banned
  if (!user.banned) {
    user.banReason = undefined
    user.bannedUntil = undefined
  }
  pushAdminLog(
    db,
    actor,
    user.banned ? 'Foydalanuvchi bloklandi' : 'Foydalanuvchi blokdan chiqarildi',
    `@${user.username}`
  )
  writeDbFile(db)
  return { success: true, banned: user.banned }
}

export function adminDeleteOffer(
  offerId: string,
  actor?: { id: number; username: string; role?: UserRole }
): boolean {
  const db = ensureDbFile()
  const index = db.offers.findIndex((o) => o.id === offerId)
  if (index === -1) return false
  const [removed] = db.offers.splice(index, 1)
  if (actor) {
    pushAdminLog(db, actor, 'Taklif o‘chirildi', removed.id, `${removed.canTeach} (@${removed.username || 'noma’lum'})`)
  }
  writeDbFile(db)
  return true
}

export function adminAdjustUserCoins(
  userId: number,
  delta: number,
  actor?: { id: number; username: string; role?: UserRole }
): number | null {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return null
  user.coins = Math.max(0, (user.coins || 0) + delta)
  pushTransaction(db, {
    id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    userId: user.id,
    userName: user.name,
    userUsername: user.username,
    type: 'admin_adjust',
    coinsDelta: delta,
    amountUzs: 0,
    status: 'completed',
    note: actor ? `Admin (@${actor.username}) tomonidan tuzatish` : 'Admin tuzatishi',
    reviewedBy: actor?.username,
    createdAt: new Date().toISOString(),
  })
  if (actor) {
    pushAdminLog(db, actor, 'Tanga balansi tahrirlandi', `@${user.username}`, `${delta > 0 ? `+${delta}` : delta} ◈`)
  }
  writeDbFile(db)
  return user.coins
}

export function getAdminLogs(): AdminLog[] {
  const db = ensureDbFile()
  return (db.adminLogs || []).slice(0, 1000)
}

// ---------------- SMTP EMAIL SOZLAMALARI ----------------
export function getSmtpSettings(): SmtpSettings | null {
  const db = ensureDbFile()
  return db.smtpSettings || null
}

export function getMaskedSmtpSettings() {
  const envConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
  const resendConfigured = Boolean(process.env.RESEND_API_KEY)
  const dbCfg = getSmtpSettings()

  return {
    envConfigured,
    resendConfigured,
    host: dbCfg?.host || process.env.SMTP_HOST || 'smtp.gmail.com',
    port: dbCfg?.port || Number(process.env.SMTP_PORT || 465),
    secure: dbCfg ? dbCfg.secure : Number(process.env.SMTP_PORT || 465) === 465,
    user: dbCfg?.user || process.env.SMTP_USER || '',
    hasPassword: Boolean(dbCfg?.pass || process.env.SMTP_PASS),
    from: dbCfg?.from || process.env.SMTP_FROM || dbCfg?.user || process.env.SMTP_USER || '',
    enabled: dbCfg ? dbCfg.enabled : envConfigured,
    updatedAt: dbCfg?.updatedAt,
  }
}

export function saveSmtpSettings(
  data: {
    host: string
    port: number
    secure: boolean
    user: string
    pass?: string
    from: string
    enabled: boolean
  },
  actor: { id: number; username: string; role?: UserRole }
): { success: boolean; error?: string } {
  const db = ensureDbFile()
  const existingPass = db.smtpSettings?.pass || process.env.SMTP_PASS || ''
  const nextPass = data.pass && data.pass.trim() ? data.pass.trim() : existingPass

  if (data.enabled && (!data.host.trim() || !data.user.trim() || !nextPass)) {
    return { success: false, error: 'SMTP yoqilishi uchun Host, Email va Parol (App Password) majburiy' }
  }

  db.smtpSettings = {
    host: data.host.trim(),
    port: Math.max(1, Math.min(65535, Math.floor(data.port || 465))),
    secure: Boolean(data.secure),
    user: data.user.trim(),
    pass: nextPass,
    from: (data.from || data.user).trim(),
    enabled: Boolean(data.enabled),
    updatedAt: new Date().toISOString(),
  }

  pushAdminLog(
    db,
    actor,
    'SMTP sozlamalari yangilandi',
    db.smtpSettings.host,
    `${db.smtpSettings.user} (${db.smtpSettings.enabled ? 'Faol' : 'O‘chiq'})`
  )
  writeDbFile(db)
  return { success: true }
}

// ---------------- BILDIRISHNOMALAR (NOTIFICATIONS) ----------------
export function pushNotification(
  db: DatabaseSchema,
  data: Omit<AppNotification, 'id' | 'read' | 'createdAt'>
) {
  if (!Array.isArray(db.notifications)) db.notifications = []
  const item: AppNotification = {
    ...data,
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    read: false,
    createdAt: new Date().toISOString(),
  }
  db.notifications.unshift(item)
  if (db.notifications.length > 1000) {
    db.notifications = db.notifications.slice(0, 1000)
  }
  try {
    sendToUser(data.userId, { type: 'notification', notification: item })
  } catch {}
}

export function getUserNotifications(userId: number) {
  const db = ensureDbFile()
  const list = (db.notifications || []).filter((n) => n.userId === userId).slice(0, 30)
  const unreadCount = list.filter((n) => !n.read).length
  return { notifications: list, unreadCount }
}

export function markNotificationsRead(userId: number, notificationId?: string) {
  const db = ensureDbFile()
  if (!Array.isArray(db.notifications)) return 0
  let updated = 0
  for (const n of db.notifications) {
    if (n.userId === userId && (!notificationId || n.id === notificationId) && !n.read) {
      n.read = true
      updated++
    }
  }
  if (updated > 0) writeDbFile(db)
  return updated
}

// ---------------- REYTING VA SHARHLAR (USER REVIEWS) ----------------
export function getReviewsForUser(params: { userId?: number; username?: string }) {
  const db = ensureDbFile()
  const cleanUsername = params.username?.toLowerCase().trim().replace(/^@/, '')
  const reviews = (db.reviews || []).filter((r) => {
    if (params.userId !== undefined && r.targetUserId === params.userId) return true
    if (cleanUsername && r.targetUsername.toLowerCase() === cleanUsername) return true
    return false
  })
  const totalCount = reviews.length
  const averageRating =
    totalCount > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / totalCount).toFixed(1)
      : '5.0'
  return { reviews, averageRating, totalCount }
}

export function upsertUserReview(data: {
  targetUserId?: number
  targetUsername: string
  reviewer: Pick<User, 'id' | 'name' | 'username' | 'avatar'>
  rating: number
  comment: string
}): { success: boolean; review?: UserReview; averageRating?: string; totalCount?: number; error?: string } {
  const db = ensureDbFile()
  if (!Array.isArray(db.reviews)) db.reviews = []

  const cleanTargetUsername = data.targetUsername.toLowerCase().trim().replace(/^@/, '')
  if (!cleanTargetUsername) {
    return { success: false, error: 'Foydalanuvchi username ko‘rsatilmagan' }
  }

  const targetUser =
    (data.targetUserId !== undefined ? db.users.find((u) => u.id === data.targetUserId) : undefined) ||
    db.users.find((u) => u.username.toLowerCase() === cleanTargetUsername)

  if (
    (targetUser && targetUser.id === data.reviewer.id) ||
    cleanTargetUsername === data.reviewer.username.toLowerCase()
  ) {
    return { success: false, error: 'O‘zingizga o‘zingiz baho bera olmaysiz' }
  }

  // Prevent drive-by fake reviews: require prior contact unlock or swap interaction
  const reviewerUser = db.users.find((u) => u.id === data.reviewer.id)
  if (reviewerUser && targetUser) {
    const unlocked = hasContactUnlockBetween(db, reviewerUser, targetUser)
    const swapped = (db.swaps || []).some(
      (s) =>
        (s.status === 'accepted' || s.status === 'completed') &&
        ((s.senderId === reviewerUser.id && (s.receiverId === targetUser.id || s.receiverUsername.toLowerCase() === cleanTargetUsername)) ||
          (s.receiverId === reviewerUser.id && s.senderId === targetUser.id))
    )
    if (!unlocked && !swapped) {
      return {
        success: false,
        error: 'Baho qoldirish uchun avval ushbu a‘zo kontaktini oching yoki almashuvni qabul qiling',
      }
    }
  }

  const validRating = Math.max(1, Math.min(5, Math.round(data.rating)))
  const cleanComment = data.comment.trim().slice(0, 300)
  if (cleanComment.length < 3) {
    return { success: false, error: 'Sharh kamida 3 ta belgidan iborat bo‘lishi kerak' }
  }

  const existing = db.reviews.find(
    (r) =>
      r.reviewerId === data.reviewer.id &&
      (r.targetUsername.toLowerCase() === cleanTargetUsername ||
        (targetUser && r.targetUserId === targetUser.id))
  )

  let saved: UserReview
  if (existing) {
    existing.rating = validRating
    existing.comment = cleanComment
    existing.reviewerName = data.reviewer.name
    existing.reviewerAvatar = data.reviewer.avatar
    existing.createdAt = new Date().toISOString()
    saved = existing
  } else {
    saved = {
      id: `rev-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      targetUserId: targetUser?.id ?? data.targetUserId,
      targetUsername: targetUser?.username || cleanTargetUsername,
      reviewerId: data.reviewer.id,
      reviewerName: data.reviewer.name,
      reviewerUsername: data.reviewer.username,
      reviewerAvatar: data.reviewer.avatar,
      rating: validRating,
      comment: cleanComment,
      createdAt: new Date().toISOString(),
    }
    db.reviews.unshift(saved)
  }

  if (targetUser) {
    pushNotification(db, {
      userId: targetUser.id,
      type: 'review',
      title: `Yangi baho: ${validRating} ★`,
      body: `@${data.reviewer.username} sizga ${validRating} yulduzli baho qoldirdi: "${cleanComment.slice(0, 60)}"`,
    })
  }

  writeDbFile(db)
  const summary = getReviewsForUser({ userId: targetUser?.id, username: cleanTargetUsername })
  return {
    success: true,
    review: saved,
    averageRating: summary.averageRating,
    totalCount: summary.totalCount,
  }
}

// ---------------- BARTER ALMASHUV SO'ROVLARI (SWAPS) ----------------
export function createSwapRequest(data: {
  offerId: string
  sender: Pick<User, 'id' | 'name' | 'username'>
  proposedSkill: string
  message: string
  format?: 'online' | 'offline' | 'hybrid'
  scheduleNote?: string
}): { success: boolean; swap?: SwapRequest; error?: string } {
  const db = ensureDbFile()
  if (!Array.isArray(db.swaps)) db.swaps = []

  const offer = db.offers.find((o) => o.id === data.offerId)
  if (!offer) {
    return { success: false, error: 'Taklif topilmadi' }
  }
  if (offer.paused) {
    return { success: false, error: 'Bu taklif muallif tomonidan vaqtincha to‘xtatilgan' }
  }

  if (
    offer.userId === data.sender.id ||
    offer.username?.toLowerCase() === data.sender.username.toLowerCase()
  ) {
    return { success: false, error: 'O‘zingizning e‘loningizga almashuv taklifi yubora olmaysiz' }
  }

  const receiverUser =
    (offer.userId ? db.users.find((u) => u.id === offer.userId) : undefined) ||
    (offer.username ? db.users.find((u) => u.username.toLowerCase() === offer.username?.toLowerCase()) : undefined)

  const duplicatePending = db.swaps.find(
    (s) =>
      s.offerId === offer.id &&
      s.senderId === data.sender.id &&
      s.status === 'pending'
  )
  if (duplicatePending) {
    return { success: false, error: 'Siz bu taklifga allaqachon kutilayotgan almashuv so‘rovi yuborgansiz' }
  }

  const cleanSkill = data.proposedSkill.trim().slice(0, 100)
  const cleanMsg = data.message.trim().slice(0, 400)
  const cleanSchedule = data.scheduleNote?.trim().slice(0, 120)
  if (cleanSkill.length < 2 || cleanMsg.length < 4) {
    return { success: false, error: 'Taklif qilayotgan ko‘nikma va xabarni kiriting' }
  }

  const now = new Date().toISOString()
  const swap: SwapRequest = {
    id: `swap-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    offerId: offer.id,
    offerCanTeach: offer.canTeach,
    offerWantsToLearn: offer.wantsToLearn,
    senderId: data.sender.id,
    senderName: data.sender.name,
    senderUsername: data.sender.username,
    receiverId: receiverUser?.id ?? offer.userId,
    receiverName: receiverUser?.name || offer.name,
    receiverUsername: receiverUser?.username || offer.username || 'user',
    proposedSkill: cleanSkill,
    message: cleanMsg,
    format: data.format || 'online',
    ...(cleanSchedule ? { scheduleNote: cleanSchedule } : {}),
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  }

  db.swaps.unshift(swap)

  if (receiverUser) {
    pushNotification(db, {
      userId: receiverUser.id,
      type: 'swap_request',
      title: 'Yangi almashuv taklifi!',
      body: `@${data.sender.username} sizning "${offer.canTeach}" e‘loningizga "${cleanSkill}" ko‘nikmasini taklif qildi.`,
    })
  }

  writeDbFile(db)
  return { success: true, swap }
}

export function getUserSwaps(userId: number, username?: string) {
  const db = ensureDbFile()
  const swaps = db.swaps || []
  const cleanUsername = username?.toLowerCase()

  const incoming = swaps.filter(
    (s) =>
      s.receiverId === userId ||
      (cleanUsername && s.receiverUsername.toLowerCase() === cleanUsername && s.senderId !== userId)
  )
  const outgoing = swaps.filter((s) => s.senderId === userId)
  const completedCount = swaps.filter((s) => s.status === 'completed').length

  return { incoming, outgoing, totalCompletedSwaps: 840 + completedCount }
}

export function updateSwapStatus(
  swapId: string,
  actor: Pick<User, 'id' | 'username'>,
  nextStatus: 'accepted' | 'declined' | 'completed' | 'cancelled'
): { success: boolean; swap?: SwapRequest; coins?: number; error?: string } {
  const db = ensureDbFile()
  if (!Array.isArray(db.swaps)) return { success: false, error: 'Almashuv topilmadi' }

  const swap = db.swaps.find((s) => s.id === swapId)
  if (!swap) return { success: false, error: 'Almashuv so‘rovi topilmadi' }

  const isReceiver =
    swap.receiverId === actor.id ||
    swap.receiverUsername.toLowerCase() === actor.username.toLowerCase()
  const isSender = swap.senderId === actor.id

  if (nextStatus === 'cancelled') {
    if (!isSender) {
      return { success: false, error: 'Faqat taklif yuboruvchi so‘rovni bekor qila oladi' }
    }
    if (swap.status !== 'pending') {
      return { success: false, error: 'Faqat kutilayotgan so‘rovni bekor qilish mumkin' }
    }
  }
  if ((nextStatus === 'accepted' || nextStatus === 'declined') && !isReceiver) {
    return { success: false, error: 'Faqat taklif oluvchi qabul qilishi yoki rad etishi mumkin' }
  }
  if (nextStatus === 'completed' && !isReceiver && !isSender) {
    return { success: false, error: 'Bu almashuvni yakunlash huquqingiz yo‘q' }
  }
  if (nextStatus === 'completed' && swap.status !== 'accepted') {
    return { success: false, error: 'Avval almashuv qabul qilingan bo‘lishi kerak' }
  }

  swap.status = nextStatus
  swap.updatedAt = new Date().toISOString()

  let actorCoins: number | undefined
  if (nextStatus === 'completed') {
    const sender = db.users.find((u) => u.id === swap.senderId)
    const receiver = swap.receiverId ? db.users.find((u) => u.id === swap.receiverId) : undefined
    for (const participant of [sender, receiver]) {
      if (participant) {
        participant.coins = (participant.coins || 0) + 1
        pushTransaction(db, {
          id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          userId: participant.id,
          userName: participant.name,
          userUsername: participant.username,
          type: 'daily_bonus',
          coinsDelta: 1,
          amountUzs: 0,
          status: 'completed',
          note: `Muvaffaqiyatli almashuv bonusi (#${swap.id})`,
          createdAt: new Date().toISOString(),
        })
        if (participant.id === actor.id) actorCoins = participant.coins
      }
    }
  }

  const otherUserId = isSender ? swap.receiverId : swap.senderId
  if (otherUserId) {
    const statusText =
      nextStatus === 'accepted'
        ? 'qabul qilindi'
        : nextStatus === 'declined'
          ? 'rad etildi'
          : nextStatus === 'cancelled'
            ? 'bekor qilindi'
            : 'muvaffaqiyatli yakunlandi (+1 tanga bonus)'
    pushNotification(db, {
      userId: otherUserId,
      type: 'swap_update',
      title: `Almashuv ${statusText}`,
      body: `@${actor.username} "${swap.offerCanTeach} / ${swap.proposedSkill}" almashuvini ${statusText}.`,
    })
  }

  writeDbFile(db)
  return { success: true, swap, coins: actorCoins }
}

// ---------------- 3-IN-1 REAL-TIME CHAT SYSTEM ----------------
export const COMMUNITY_CONVERSATION_ID = 'community'

export function buildPrivateConversationId(userIdA: number, userIdB: number): string {
  const [first, second] = userIdA < userIdB ? [userIdA, userIdB] : [userIdB, userIdA]
  return `priv_${first}_${second}`
}

export function hasContactUnlockBetween(
  db: DatabaseSchema,
  userA: User,
  userB: User
): boolean {
  const aUnlocked = new Set(userA.unlockedOfferIds || [])
  const bUnlocked = new Set(userB.unlockedOfferIds || [])

  for (const offer of db.offers) {
    const belongsToB =
      offer.userId === userB.id ||
      (offer.username && offer.username.toLowerCase() === userB.username.toLowerCase())
    if (belongsToB && aUnlocked.has(offer.id)) return true

    const belongsToA =
      offer.userId === userA.id ||
      (offer.username && offer.username.toLowerCase() === userA.username.toLowerCase())
    if (belongsToA && bUnlocked.has(offer.id)) return true
  }

  return false
}

export function getOrCreatePrivateConversation(
  currentUserId: number,
  targetUserId: number
): {
  success: boolean
  conversation?: ChatConversation
  targetUser?: User
  error?: string
  status?: number
} {
  if (currentUserId === targetUserId) {
    return { success: false, error: 'O‘zingiz bilan shaxsiy chat ochib bo‘lmaydi', status: 400 }
  }

  const db = ensureDbFile()
  const currentUser = db.users.find((u) => u.id === currentUserId)
  const targetUser = db.users.find((u) => u.id === targetUserId)

  if (!currentUser || !targetUser || targetUser.banned) {
    return { success: false, error: 'Foydalanuvchi topilmadi', status: 404 }
  }

  const convId = buildPrivateConversationId(currentUserId, targetUserId)
  const existing = (db.conversations || []).find((c) => c.id === convId && c.type === 'private')

  if (existing) {
    return { success: true, conversation: existing, targetUser }
  }

  // Strict server-side contact-unlock verification
  if (!hasContactUnlockBetween(db, currentUser, targetUser)) {
    return {
      success: false,
      error: 'Shaxsiy chat ochish uchun avval ushbu foydalanuvchining kontaktini oching (1 tanga)',
      status: 403,
    }
  }

  if (!Array.isArray(db.conversations)) db.conversations = []
  const now = new Date().toISOString()
  const conv: ChatConversation = {
    id: convId,
    type: 'private',
    participants: [currentUserId, targetUserId].sort((a, b) => a - b),
    lastMessage: '',
    lastMessageAt: now,
    createdAt: now,
  }
  db.conversations.unshift(conv)
  writeDbFile(db)

  return { success: true, conversation: conv, targetUser }
}

export function canUserAccessConversation(
  userId: number,
  conversationId: string
): { allowed: boolean; conversation?: ChatConversation; error?: string; status?: number } {
  const db = ensureDbFile()
  const conv = (db.conversations || []).find((c) => c.id === conversationId)
  if (!conv) {
    return { allowed: false, error: 'Suhbat topilmadi', status: 404 }
  }
  if (conv.type === 'community') {
    return { allowed: true, conversation: conv }
  }
  if (conv.participants.length !== 2 || !conv.participants.includes(userId)) {
    return { allowed: false, error: 'Bu suhbatga kirish huquqingiz yo‘q', status: 403 }
  }
  const otherId = conv.participants.find((id) => id !== userId)
  const currentUser = db.users.find((u) => u.id === userId)
  const otherUser = otherId !== undefined ? db.users.find((u) => u.id === otherId) : undefined
  if (!currentUser || !otherUser || otherUser.banned) {
    return { allowed: false, error: 'Suhbatdosh topilmadi', status: 404 }
  }
  return { allowed: true, conversation: conv }
}

export function getUserConversationsSummary(userId: number) {
  const db = ensureDbFile()
  const conversations = db.conversations || []
  const messages = db.chatMessages || []
  const userById = new Map(db.users.map((u) => [u.id, u]))

  // Index unread counts per conversation in a single pass
  const unreadMap = new Map<string, number>()
  for (const m of messages) {
    if (m.senderId !== userId && !m.readBy.includes(userId)) {
      unreadMap.set(m.conversationId, (unreadMap.get(m.conversationId) || 0) + 1)
    }
  }

  const comm = conversations.find((c) => c.id === COMMUNITY_CONVERSATION_ID) || {
    id: COMMUNITY_CONVERSATION_ID,
    type: 'community' as const,
    participants: [],
    lastMessage: 'Swaply Community chatiga xush kelibsiz!',
    lastMessageAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  }

  const communitySummary = {
    id: comm.id,
    type: 'community' as const,
    title: 'Community',
    subtitle: 'Barcha Swaply foydalanuvchilari',
    lastMessage: comm.lastMessage || '',
    lastMessageAt: comm.lastMessageAt || comm.createdAt,
    unreadCount: unreadMap.get(comm.id) || 0,
  }

  const privateList = conversations
    .filter((c) => c.type === 'private' && c.participants.includes(userId))
    .map((c) => {
      const otherId = c.participants.find((id) => id !== userId)
      const other = otherId !== undefined ? userById.get(otherId) : undefined
      return {
        id: c.id,
        type: 'private' as const,
        title: other?.name || 'Foydalanuvchi',
        subtitle: other ? `@${other.username}` : '',
        avatar: other?.avatar || '',
        targetUserId: other?.id,
        targetUsername: other?.username,
        targetRole: other?.role || 'user',
        targetVerified: Boolean(other && (other.verified || other.role === 'admin' || other.role === 'supporter')),
        lastMessage: c.lastMessage || 'Yangi suhbat boshlandi',
        lastMessageAt: c.lastMessageAt || c.createdAt,
        unreadCount: unreadMap.get(c.id) || 0,
      }
    })
    .sort((a, b) => (b.lastMessageAt || '').localeCompare(a.lastMessageAt || ''))

  const totalUnread =
    communitySummary.unreadCount +
    privateList.reduce((sum, item) => sum + item.unreadCount, 0)

  return {
    community: communitySummary,
    conversations: privateList,
    totalUnread,
  }
}

export function getConversationMessages(
  conversationId: string,
  limit = 30,
  before?: string | null
) {
  const db = ensureDbFile()
  const safeLimit = Math.max(1, Math.min(50, limit))
  const userById = new Map(db.users.map((u) => [u.id, u]))
  let list = (db.chatMessages || []).filter((m) => m.conversationId === conversationId)

  if (before) {
    list = list.filter((m) => m.createdAt < before)
  }

  // Chronological order (oldest -> newest), take latest `safeLimit`
  list.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const hasMore = list.length > safeLimit
  const rawSlice = hasMore ? list.slice(list.length - safeLimit) : list
  const slice = rawSlice.map((m) => {
    const liveSender = userById.get(m.senderId)
    const senderRole = liveSender?.role || m.senderRole || 'user'
    const senderVerified = Boolean(
      liveSender
        ? liveSender.verified || liveSender.role === 'admin' || liveSender.role === 'supporter'
        : m.senderVerified || senderRole === 'admin' || senderRole === 'supporter'
    )
    return {
      ...m,
      senderRole,
      senderVerified,
    }
  })
  const nextCursor = hasMore && slice.length > 0 ? slice[0].createdAt : null

  return {
    messages: slice,
    hasMore,
    nextCursor,
  }
}

export function saveChatMessage(data: {
  conversationId: string
  sender: Pick<User, 'id' | 'name' | 'username' | 'avatar' | 'role' | 'verified'>
  text: string
}): { success: boolean; message?: ChatMessage; participants?: number[]; error?: string; status?: number } {
  const access = canUserAccessConversation(data.sender.id, data.conversationId)
  if (!access.allowed || !access.conversation) {
    return {
      success: false,
      error: access.error || 'Ruxsat yo‘q',
      status: access.status || 403,
    }
  }

  const trimmed = data.text.trim()
  if (!trimmed) {
    return { success: false, error: 'Xabar matni bo‘sh bo‘lmasligi kerak', status: 400 }
  }
  if (trimmed.length > 1000) {
    return { success: false, error: 'Xabar ko‘pi bilan 1000 ta belgidan iborat bo‘lishi kerak', status: 400 }
  }

  const db = ensureDbFile()
  if (!Array.isArray(db.chatMessages)) db.chatMessages = []

  const senderRole = data.sender.role || 'user'
  const senderVerified = Boolean(
    data.sender.verified || senderRole === 'admin' || senderRole === 'supporter'
  )

  const now = new Date().toISOString()
  const msg: ChatMessage = {
    id: `msg-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    conversationId: data.conversationId,
    senderId: data.sender.id,
    senderName: data.sender.name,
    senderUsername: data.sender.username,
    senderAvatar: data.sender.avatar || '',
    senderRole,
    senderVerified,
    text: trimmed,
    readBy: [data.sender.id],
    createdAt: now,
  }

  db.chatMessages.push(msg)
  if (db.chatMessages.length > 5000) {
    db.chatMessages = db.chatMessages.slice(-5000)
  }

  const conv = (db.conversations || []).find((c) => c.id === data.conversationId)
  if (conv) {
    conv.lastMessage = trimmed.slice(0, 140)
    conv.lastMessageAt = now
  }

  writeDbFile(db)
  return {
    success: true,
    message: msg,
    participants: access.conversation.participants,
  }
}

export function markConversationRead(userId: number, conversationId: string): number {
  const db = ensureDbFile()
  let count = 0
  for (const m of db.chatMessages || []) {
    if (m.conversationId === conversationId && !m.readBy.includes(userId)) {
      m.readBy.push(userId)
      count++
    }
  }
  if (count > 0) writeDbFile(db)
  return count
}

export function getAssistantHistory(userId: number): AssistantMessage[] {
  const db = ensureDbFile()
  return (db.assistantMessages || [])
    .filter((m) => m.userId === userId)
    .slice(-50)
}

export function appendAssistantMessages(
  userId: number,
  userText: string,
  assistantText: string,
  locale: 'UZ' | 'RU' | 'EN',
  source: 'rule' | 'gemini' | 'fallback'
): { userMsg: AssistantMessage; assistantMsg: AssistantMessage } {
  const db = ensureDbFile()
  if (!Array.isArray(db.assistantMessages)) db.assistantMessages = []

  const now = Date.now()
  const userMsg: AssistantMessage = {
    id: `ast-u-${now}-${Math.floor(Math.random() * 1000)}`,
    userId,
    role: 'user',
    text: userText.trim(),
    locale,
    createdAt: new Date(now).toISOString(),
  }
  const assistantMsg: AssistantMessage = {
    id: `ast-a-${now + 1}-${Math.floor(Math.random() * 1000)}`,
    userId,
    role: 'assistant',
    text: assistantText.trim(),
    locale,
    source,
    createdAt: new Date(now + 1).toISOString(),
  }

  db.assistantMessages.push(userMsg, assistantMsg)
  if (db.assistantMessages.length > 2000) {
    db.assistantMessages = db.assistantMessages.slice(-2000)
  }
  writeDbFile(db)
  return { userMsg, assistantMsg }
}

export function clearAssistantHistory(userId: number) {
  const db = ensureDbFile()
  if (!Array.isArray(db.assistantMessages)) return
  db.assistantMessages = db.assistantMessages.filter((m) => m.userId !== userId)
  writeDbFile(db)
}

// ---------------- OAUTH (GOOGLE & TELEGRAM) SOZLAMALARI ----------------
export function getDbOAuthSettings(): OAuthSettings | null {
  const row = sqlOne<Record<string, unknown>>('SELECT * FROM oauth_settings WHERE id = 1')
  if (!row) return null
  return {
    googleEnabled: Boolean(row.google_enabled),
    googleClientId: String(row.google_client_id || ''),
    googleClientSecret: String(row.google_client_secret || ''),
    telegramEnabled: Boolean(row.telegram_enabled),
    telegramBotUsername: String(row.telegram_bot_username || ''),
    telegramBotToken: String(row.telegram_bot_token || ''),
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  }
}

export function getResolvedOAuthConfig(): {
  google: { enabled: boolean; clientId: string; clientSecret: string; source: 'db' | 'env' | 'none' }
  telegram: { enabled: boolean; botUsername: string; botToken: string; botId: string; source: 'db' | 'env' | 'none' }
} {
  const dbCfg = getDbOAuthSettings()

  const envGoogleId = (process.env.GOOGLE_CLIENT_ID || '').trim()
  const envGoogleSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim()
  const useDbGoogle = Boolean(dbCfg && dbCfg.googleEnabled && dbCfg.googleClientId && dbCfg.googleClientSecret)
  const useEnvGoogle = Boolean(
    !useDbGoogle &&
      envGoogleId &&
      envGoogleSecret &&
      !(dbCfg && dbCfg.googleClientId && !dbCfg.googleEnabled)
  )

  const google = useDbGoogle
    ? {
        enabled: true,
        clientId: dbCfg!.googleClientId.trim(),
        clientSecret: dbCfg!.googleClientSecret.trim(),
        source: 'db' as const,
      }
    : useEnvGoogle
      ? {
          enabled: true,
          clientId: envGoogleId,
          clientSecret: envGoogleSecret,
          source: 'env' as const,
        }
      : { enabled: false, clientId: '', clientSecret: '', source: 'none' as const }

  const envTgUser = (process.env.TELEGRAM_BOT_USERNAME || process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || '')
    .trim()
    .replace(/^@/, '')
  const envTgToken = (process.env.TELEGRAM_BOT_TOKEN || '').trim()
  const useDbTg = Boolean(dbCfg && dbCfg.telegramEnabled && dbCfg.telegramBotUsername && dbCfg.telegramBotToken)
  const useEnvTg = Boolean(
    !useDbTg &&
      envTgUser &&
      envTgToken &&
      !(dbCfg && dbCfg.telegramBotUsername && !dbCfg.telegramEnabled)
  )

  const rawTgToken = useDbTg ? dbCfg!.telegramBotToken.trim() : useEnvTg ? envTgToken : ''
  const rawTgUsername = useDbTg
    ? dbCfg!.telegramBotUsername.trim().replace(/^@/, '')
    : useEnvTg
      ? envTgUser
      : ''
  const botId = rawTgToken.includes(':') ? rawTgToken.split(':')[0].trim() : ''

  const telegram =
    rawTgUsername && rawTgToken && /^\d+$/.test(botId)
      ? {
          enabled: true,
          botUsername: rawTgUsername,
          botToken: rawTgToken,
          botId,
          source: useDbTg ? ('db' as const) : ('env' as const),
        }
      : { enabled: false, botUsername: '', botToken: '', botId: '', source: 'none' as const }

  return { google, telegram }
}

export function getPublicOAuthProviders() {
  const cfg = getResolvedOAuthConfig()
  return {
    google: { enabled: cfg.google.enabled },
    telegram: {
      enabled: cfg.telegram.enabled,
      botUsername: cfg.telegram.botUsername,
      botId: cfg.telegram.botId,
    },
  }
}

export function getMaskedOAuthSettings() {
  const dbCfg = getDbOAuthSettings()
  const resolved = getResolvedOAuthConfig()
  const envGoogleConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)
  const envTelegramConfigured = Boolean(
    (process.env.TELEGRAM_BOT_USERNAME || process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME) &&
      process.env.TELEGRAM_BOT_TOKEN
  )

  return {
    envGoogleConfigured,
    envTelegramConfigured,
    googleEnabled: dbCfg ? dbCfg.googleEnabled : envGoogleConfigured,
    googleClientId: dbCfg?.googleClientId || process.env.GOOGLE_CLIENT_ID || '',
    hasGoogleSecret: Boolean(dbCfg?.googleClientSecret || process.env.GOOGLE_CLIENT_SECRET),
    telegramEnabled: dbCfg ? dbCfg.telegramEnabled : envTelegramConfigured,
    telegramBotUsername:
      dbCfg?.telegramBotUsername ||
      (process.env.TELEGRAM_BOT_USERNAME || process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME || '').replace(/^@/, ''),
    hasTelegramToken: Boolean(dbCfg?.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN),
    effectiveGoogleActive: resolved.google.enabled,
    effectiveTelegramActive: resolved.telegram.enabled,
    updatedAt: dbCfg?.updatedAt,
  }
}

export function saveOAuthSettings(
  data: {
    googleEnabled: boolean
    googleClientId: string
    googleClientSecret?: string
    telegramEnabled: boolean
    telegramBotUsername: string
    telegramBotToken?: string
  },
  actor: { id: number; username: string; role?: UserRole }
): { success: boolean; error?: string } {
  const db = ensureDbFile()
  const existing = getDbOAuthSettings()

  const nextGoogleId = data.googleClientId.trim()
  const nextGoogleSecret =
    data.googleClientSecret && data.googleClientSecret.trim()
      ? data.googleClientSecret.trim()
      : existing?.googleClientSecret || process.env.GOOGLE_CLIENT_SECRET || ''

  const nextTgUser = data.telegramBotUsername.trim().replace(/^@/, '')
  const nextTgToken =
    data.telegramBotToken && data.telegramBotToken.trim()
      ? data.telegramBotToken.trim()
      : existing?.telegramBotToken || process.env.TELEGRAM_BOT_TOKEN || ''

  if (data.googleEnabled && (!nextGoogleId || !nextGoogleSecret)) {
    return {
      success: false,
      error: 'Google kirishni yoqish uchun Client ID va Client Secret majburiy',
    }
  }

  if (data.telegramEnabled) {
    if (!nextTgUser || !nextTgToken) {
      return {
        success: false,
        error: 'Telegram kirishni yoqish uchun Bot Username va Bot Token majburiy',
      }
    }
    if (!/^\d+:[\w-]+$/.test(nextTgToken)) {
      return {
        success: false,
        error: 'Telegram Bot Token formati noto‘g‘ri (masalan: 123456789:ABCdef...)',
      }
    }
  }

  const now = new Date().toISOString()
  sqlExec(
    `INSERT OR REPLACE INTO oauth_settings (id, google_enabled, google_client_id, google_client_secret, telegram_enabled, telegram_bot_username, telegram_bot_token, updated_at)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.googleEnabled ? 1 : 0,
      nextGoogleId,
      nextGoogleSecret,
      data.telegramEnabled ? 1 : 0,
      nextTgUser,
      nextTgToken,
      now,
    ]
  )
  persistSqlDb()

  pushAdminLog(
    db,
    actor,
    'OAuth sozlamalari yangilandi',
    'Google / Telegram',
    `Google: ${data.googleEnabled ? 'Faol' : 'O‘chiq'}, Telegram: ${data.telegramEnabled ? 'Faol' : 'O‘chiq'}`
  )
  writeDbFile(db)
  return { success: true }
}

// ---------------- ADMIN: KENGAYTIRILGAN BOSHQARUV ----------------
type AdminActor = { id: number; username: string; role?: UserRole }

/** Muvaffaqiyatli kirishdan keyin oxirgi kirish vaqtini yozadi. */
export function recordUserLogin(userId: number): void {
  try {
    const db = ensureDbFile()
    const user = db.users.find((u) => u.id === userId)
    if (!user) return
    user.lastLoginAt = new Date().toISOString()
    writeDbFile(db)
  } catch (error) {
    console.error('recordUserLogin error:', error)
  }
}

/** Token berilgan vaqt sessiyalar bekor qilinganidan oldin bo'lsa, token yaroqsiz. */
export function isTokenRevokedForUser(user: User, issuedAtSec?: number): boolean {
  if (!user.sessionsRevokedAt || !issuedAtSec) return false
  const revokedAt = Date.parse(user.sessionsRevokedAt)
  if (!Number.isFinite(revokedAt)) return false
  return issuedAtSec * 1000 + 999 < revokedAt
}

export function adminSetUserBan(
  userId: number,
  options: { banned: boolean; reason?: string; days?: number },
  actor: AdminActor
): { success: boolean; error?: string; user?: User } {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return { success: false, error: 'Foydalanuvchi topilmadi' }
  if (user.username === 'amir' || user.id === actor.id) {
    return { success: false, error: 'O‘zingizni yoki bosh adminni bloklab bo‘lmaydi' }
  }
  if (options.banned) {
    if (user.role === 'admin' && actor.role !== 'admin') {
      return { success: false, error: 'Adminni faqat bosh admin bloklay oladi' }
    }
    const reason = (options.reason || '').trim().slice(0, 300)
    const days = options.days && options.days > 0 ? Math.min(3650, Math.floor(options.days)) : 0
    user.banned = true
    user.banReason = reason || undefined
    user.bannedUntil = days ? new Date(Date.now() + days * 86400_000).toISOString() : undefined
    user.sessionsRevokedAt = new Date().toISOString()
    pushAdminLog(
      db,
      actor,
      'Foydalanuvchi bloklandi',
      `@${user.username}`,
      `${days ? `${days} kunga` : 'Muddatsiz'}${reason ? ` — ${reason.slice(0, 80)}` : ''}`
    )
  } else {
    user.banned = false
    user.banReason = undefined
    user.bannedUntil = undefined
    pushAdminLog(db, actor, 'Foydalanuvchi blokdan chiqarildi', `@${user.username}`)
    pushNotification(db, {
      userId: user.id,
      type: 'system',
      title: 'Hisobingiz blokdan chiqarildi',
      body: 'Swaply platformasidan yana to‘liq foydalanishingiz mumkin.',
    })
  }
  writeDbFile(db)
  return { success: true, user }
}

export function adminSetUserNote(userId: number, note: string, actor: AdminActor): boolean {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return false
  user.adminNote = note.trim().slice(0, 1000) || undefined
  pushAdminLog(db, actor, 'Ichki eslatma yangilandi', `@${user.username}`)
  writeDbFile(db)
  return true
}

export function adminRevokeUserSessions(userId: number, actor: AdminActor): boolean {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return false
  user.sessionsRevokedAt = new Date().toISOString()
  pushAdminLog(db, actor, 'Barcha sessiyalar yakunlandi', `@${user.username}`)
  writeDbFile(db)
  return true
}

export function adminSendUserNotification(
  userId: number,
  data: { title: string; body: string },
  actor: AdminActor
): boolean {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return false
  pushNotification(db, {
    userId: user.id,
    type: 'system',
    title: data.title.trim().slice(0, 120),
    body: data.body.trim().slice(0, 400),
  })
  pushAdminLog(db, actor, 'Shaxsiy xabar yuborildi', `@${user.username}`, data.title.trim().slice(0, 80))
  writeDbFile(db)
  return true
}

export function getAdminUserDetail(userId: number) {
  const db = ensureDbFile()
  const user = db.users.find((u) => u.id === userId)
  if (!user) return null
  const uname = user.username.toLowerCase()
  const transactions = (db.transactions || []).filter((t) => t.userId === user.id).slice(0, 100)
  const swaps = (db.swaps || [])
    .filter((s) => s.senderId === user.id || s.receiverId === user.id)
    .slice(0, 100)
  const reportsAgainst = (db.reports || []).filter(
    (r) => r.targetId === String(user.id) || (r.targetUsername || '').toLowerCase() === uname
  )
  const reportsFiled = (db.reports || []).filter((r) => r.reporterId === user.id)
  const reviewsReceived = (db.reviews || []).filter(
    (r) => r.targetUserId === user.id || r.targetUsername.toLowerCase() === uname
  )
  const reviewsGiven = (db.reviews || []).filter((r) => r.reviewerId === user.id)
  const avgRating =
    reviewsReceived.length > 0
      ? Math.round((reviewsReceived.reduce((sum, r) => sum + r.rating, 0) / reviewsReceived.length) * 10) / 10
      : null
  const messagesSent = (db.chatMessages || []).filter((m) => m.senderId === user.id).length
  const coinsSpent = transactions
    .filter((t) => t.type === 'spend' && t.status === 'completed')
    .reduce((sum, t) => sum + Math.abs(t.coinsDelta), 0)
  const totalPaidUzs = transactions
    .filter((t) => t.type === 'topup' && t.status === 'completed')
    .reduce((sum, t) => sum + (t.amountUzs || 0), 0)
  const activity = (db.adminLogs || [])
    .filter((l) => l.target === `@${user.username}`)
    .slice(0, 30)

  return {
    transactions,
    swaps,
    reportsAgainst,
    reportsFiled,
    reviewsReceived,
    reviewsGiven,
    avgRating,
    messagesSent,
    coinsSpent,
    totalPaidUzs,
    unlockedCount: (user.unlockedOfferIds || []).length,
    favoritesCount: (user.favoriteOfferIds || []).length,
    adminHistory: activity,
    sessionsRevokedAt: user.sessionsRevokedAt,
  }
}

export type BroadcastSegment =
  | 'all'
  | 'verified'
  | 'unverified'
  | 'staff'
  | 'new7d'
  | 'noOffers'
  | 'inactive30d'
  | 'username'

export function resolveBroadcastAudience(segment: BroadcastSegment, username?: string): User[] {
  const db = ensureDbFile()
  const users = (db.users || []).filter((u) => !u.banned)
  const now = Date.now()
  switch (segment) {
    case 'verified':
      return users.filter((u) => u.verified || u.role === 'admin' || u.role === 'supporter')
    case 'unverified':
      return users.filter((u) => !(u.verified || u.role === 'admin' || u.role === 'supporter'))
    case 'staff':
      return users.filter((u) => u.role === 'admin' || u.role === 'supporter')
    case 'new7d':
      return users.filter((u) => now - Date.parse(u.createdAt) <= 7 * 86400_000)
    case 'noOffers': {
      const withOffers = new Set<number>()
      const withOffersByName = new Set<string>()
      for (const o of db.offers) {
        if (o.userId) withOffers.add(o.userId)
        if (o.username) withOffersByName.add(o.username.toLowerCase())
      }
      return users.filter((u) => !withOffers.has(u.id) && !withOffersByName.has(u.username.toLowerCase()))
    }
    case 'inactive30d':
      return users.filter((u) => {
        const last = Date.parse(u.lastLoginAt || u.createdAt)
        return !Number.isFinite(last) || now - last > 30 * 86400_000
      })
    case 'username': {
      const clean = (username || '').trim().toLowerCase().replace(/^@/, '')
      return clean ? users.filter((u) => u.username.toLowerCase() === clean) : []
    }
    default:
      return users
  }
}

export function adminBroadcastToSegment(
  data: { title: string; body: string; segment: BroadcastSegment; username?: string },
  actor: AdminActor
): number {
  const audience = resolveBroadcastAudience(data.segment, data.username)
  if (audience.length === 0) return 0
  const db = ensureDbFile()
  for (const user of audience) {
    pushNotification(db, {
      userId: user.id,
      type: 'system',
      title: data.title.trim().slice(0, 120),
      body: data.body.trim().slice(0, 400),
    })
  }
  pushAdminLog(
    db,
    actor,
    'Ommaviy bildirishnoma yuborildi',
    `${audience.length} ta a'zo`,
    `[${data.segment}] ${data.title.trim().slice(0, 80)}`
  )
  writeDbFile(db)
  return audience.length
}

function tashkentDay(iso: string | undefined): string {
  if (!iso) return ''
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format(new Date(t))
}

export function getAdminAnalytics(rangeDays = 30) {
  const days = [7, 30, 90].includes(rangeDays) ? rangeDays : 30
  return getOrSetCache(`admin:analytics:${days}`, 20_000, () => {
    const db = ensureDbFile()
    const users = db.users || []
    const offers = db.offers || []
    const swaps = db.swaps || []
    const transactions = db.transactions || []
    const reports = db.reports || []
    const messages = db.chatMessages || []
    const now = Date.now()

    const series: Array<{
      date: string
      users: number
      offers: number
      swaps: number
      completedSwaps: number
      revenueUzs: number
      reports: number
      messages: number
      logins: number
    }> = []
    const index = new Map<string, number>()
    for (let i = days - 1; i >= 0; i--) {
      const date = tashkentDay(new Date(now - i * 86400_000).toISOString())
      index.set(date, series.length)
      series.push({ date, users: 0, offers: 0, swaps: 0, completedSwaps: 0, revenueUzs: 0, reports: 0, messages: 0, logins: 0 })
    }
    const bump = (iso: string | undefined, key: keyof (typeof series)[number], by = 1) => {
      const idx = index.get(tashkentDay(iso))
      if (idx === undefined) return
      ;(series[idx][key] as number) += by
    }
    for (const u of users) {
      bump(u.createdAt, 'users')
      bump(u.lastLoginAt, 'logins')
    }
    for (const o of offers) bump(o.createdAt, 'offers')
    for (const s of swaps) {
      bump(s.createdAt, 'swaps')
      if (s.status === 'completed') bump(s.updatedAt, 'completedSwaps')
    }
    for (const t of transactions) {
      if (t.type === 'topup' && t.status === 'completed') bump(t.createdAt, 'revenueUzs', t.amountUzs || 0)
    }
    for (const r of reports) bump(r.createdAt, 'reports')
    for (const m of messages) bump(m.createdAt, 'messages')

    const sum = (key: keyof (typeof series)[number]) =>
      series.reduce((acc, d) => acc + (typeof d[key] === 'number' ? (d[key] as number) : 0), 0)

    // Oldingi davr bilan solishtirish
    const prevStart = now - 2 * days * 86400_000
    const curStart = now - days * 86400_000
    const inPrev = (iso?: string) => {
      const t = iso ? Date.parse(iso) : NaN
      return Number.isFinite(t) && t >= prevStart && t < curStart
    }
    const previous = {
      users: users.filter((u) => inPrev(u.createdAt)).length,
      offers: offers.filter((o) => inPrev(o.createdAt)).length,
      swaps: swaps.filter((s) => inPrev(s.createdAt)).length,
      revenueUzs: transactions
        .filter((t) => t.type === 'topup' && t.status === 'completed' && inPrev(t.createdAt))
        .reduce((acc, t) => acc + (t.amountUzs || 0), 0),
    }

    // Faol foydalanuvchilar (oxirgi kirish bo'yicha)
    const activeWithin = (ms: number) =>
      users.filter((u) => {
        const t = u.lastLoginAt ? Date.parse(u.lastLoginAt) : NaN
        return Number.isFinite(t) && now - t <= ms
      }).length

    // Konversiya voronkasi
    const offerAuthors = new Set<number>()
    for (const o of offers) if (o.userId) offerAuthors.add(o.userId)
    const swapParticipants = new Set<number>()
    const completedParticipants = new Set<number>()
    for (const s of swaps) {
      swapParticipants.add(s.senderId)
      if (s.receiverId) swapParticipants.add(s.receiverId)
      if (s.status === 'completed') {
        completedParticipants.add(s.senderId)
        if (s.receiverId) completedParticipants.add(s.receiverId)
      }
    }
    const payers = new Set<number>()
    for (const t of transactions) if (t.type === 'topup' && t.status === 'completed') payers.add(t.userId)

    const countBy = <T,>(items: T[], keyFn: (item: T) => string, limit = 8) => {
      const map = new Map<string, number>()
      for (const item of items) {
        const k = keyFn(item) || 'Boshqa'
        map.set(k, (map.get(k) || 0) + 1)
      }
      return Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([label, value]) => ({ label, value }))
    }

    const completedTopups = transactions.filter((t) => t.type === 'topup' && t.status === 'completed')
    const revenueByProvider = new Map<string, number>()
    const revenueByPack = new Map<string, number>()
    for (const t of completedTopups) {
      const p = t.provider || 'boshqa'
      revenueByProvider.set(p, (revenueByProvider.get(p) || 0) + (t.amountUzs || 0))
      const pack = t.packTitle || t.packId || 'boshqa'
      revenueByPack.set(pack, (revenueByPack.get(pack) || 0) + (t.amountUzs || 0))
    }
    const toList = (m: Map<string, number>) =>
      Array.from(m.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([label, value]) => ({ label, value }))

    const swapStatus = countBy(swaps, (s) => s.status, 10)
    const reportReasons = countBy(reports, (r) => r.reasonTitle || r.reason, 10)

    const topTeachers = (() => {
      const map = new Map<number, { id: number; name: string; username: string; offers: number; completed: number }>()
      for (const u of users) map.set(u.id, { id: u.id, name: u.name, username: u.username, offers: 0, completed: 0 })
      for (const o of offers) if (o.userId && map.has(o.userId)) map.get(o.userId)!.offers++
      for (const s of swaps) {
        if (s.status !== 'completed') continue
        if (map.has(s.senderId)) map.get(s.senderId)!.completed++
        if (s.receiverId && map.has(s.receiverId)) map.get(s.receiverId)!.completed++
      }
      return Array.from(map.values())
        .filter((u) => u.offers > 0 || u.completed > 0)
        .sort((a, b) => b.completed - a.completed || b.offers - a.offers)
        .slice(0, 8)
    })()

    const paidCount = completedTopups.length
    const totalRevenue = completedTopups.reduce((acc, t) => acc + (t.amountUzs || 0), 0)

    return {
      rangeDays: days,
      series,
      totals: {
        users: sum('users'),
        offers: sum('offers'),
        swaps: sum('swaps'),
        completedSwaps: sum('completedSwaps'),
        revenueUzs: sum('revenueUzs'),
        reports: sum('reports'),
        messages: sum('messages'),
      },
      previous,
      active: {
        dau: activeWithin(86400_000),
        wau: activeWithin(7 * 86400_000),
        mau: activeWithin(30 * 86400_000),
        tracked: users.filter((u) => Boolean(u.lastLoginAt)).length,
      },
      funnel: [
        { label: 'Ro‘yxatdan o‘tgan', value: users.length },
        { label: 'Taklif joylagan', value: offerAuthors.size },
        { label: 'Almashuvda qatnashgan', value: swapParticipants.size },
        { label: 'Almashuvni yakunlagan', value: completedParticipants.size },
        { label: 'To‘lov qilgan', value: payers.size },
      ],
      breakdowns: {
        categories: countBy(offers, (o) => o.category || 'Boshqa'),
        locations: countBy(offers, (o) => o.location || 'Noma’lum'),
        authProviders: countBy(users, (u) => u.authProvider || 'email'),
        swapStatus,
        reportReasons,
        swapFormats: countBy(swaps, (s) => s.format || 'online'),
      },
      finance: {
        totalRevenueUzs: totalRevenue,
        paidTransactions: paidCount,
        avgCheckUzs: paidCount ? Math.round(totalRevenue / paidCount) : 0,
        payingUsers: payers.size,
        arpuUzs: users.length ? Math.round(totalRevenue / users.length) : 0,
        coinsInCirculation: users.reduce((acc, u) => acc + (u.coins || 0), 0),
        byProvider: toList(revenueByProvider),
        byPack: toList(revenueByPack),
        promoUsage: (db.promoCodes || [])
          .map((p) => ({ label: p.code, value: p.usedCount, max: p.maxUses, active: p.active }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 8),
      },
      topTeachers,
    }
  })
}

/** Butun SQLite bazasining zaxira nusxasi (faqat bosh admin uchun). */
export function exportDatabaseBackup(actor: AdminActor): Uint8Array {
  const db = ensureDbFile()
  pushAdminLog(db, actor, 'Ma’lumotlar bazasi zaxirasi yuklab olindi', 'swaply.sqlite')
  writeDbFile(db)
  persistSqlDb()
  return getSqlDb().export()
}
