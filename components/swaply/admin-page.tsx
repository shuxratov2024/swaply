'use client'

import { useState, useEffect, useMemo, useRef, type FormEvent } from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Ban,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  CreditCard,
  Database,
  Download,
  Flag,
  HardDrive,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Send,
  Settings,
  Shield,
  Star,
  Tag,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import type {
  ChatMessageItem,
  Gender,
  ReportItem,
  SwapRequest,
  UserReview,
  UserRole,
} from './types'
import { ConfirmActionModal } from './swaply-modals'
import { usePresence } from './use-presence'

const MAIN_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://swaply.uz').replace(/\/$/, '')

export type AuthUser = {
  id: number
  name: string
  username: string
  email: string
  avatar?: string
  bio?: string
  gender?: Gender
  role?: UserRole
  verified?: boolean
  banned?: boolean
  coins?: number
  phone?: string
  telegram?: string
  whatsapp?: string
  lastClaimDate?: string
  createdAt?: string
}

type AdminOffer = {
  id: string
  canTeach: string
  wantsToLearn: string
  category?: string
  location?: string
  paused?: boolean
  userId?: number
  userName: string
  userUsername: string
  createdAt?: string
}

type AdminUserRow = AuthUser & {
  offers?: AdminOffer[]
  offersCount?: number
  reportsCount?: number
}

type AdminTab =
  | 'overview'
  | 'users'
  | 'payments'
  | 'offers'
  | 'swaps'
  | 'reports'
  | 'chat'
  | 'logs'
  | 'smtp'
  | 'oauth'
  | 'system'

const PAGE_SIZE = 12

export function AdminPage() {
  const [tab, setTab] = useState<AdminTab>('overview')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [searchUser, setSearchUser] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [userFilter, setUserFilter] = useState<'all' | 'staff' | 'reported' | 'banned'>('all')
  const [offerSearch, setOfferSearch] = useState('')
  const [logSearch, setLogSearch] = useState('')
  const [reportFilter, setReportFilter] = useState<'all' | 'pending' | 'reviewed' | 'resolved'>('all')
  const [txFilter, setTxFilter] = useState<'all' | 'pending' | 'completed' | 'rejected'>('all')
  const [swapFilter, setSwapFilter] = useState<'all' | 'pending' | 'accepted' | 'completed' | 'declined' | 'cancelled'>('all')

  const [usersPage, setUsersPage] = useState(1)
  const [offersPage, setOffersPage] = useState(1)
  const [txPage, setTxPage] = useState(1)
  const [swapsPage, setSwapsPage] = useState(1)
  const [logsPage, setLogsPage] = useState(1)

  const [selectedOfferIds, setSelectedOfferIds] = useState<string[]>([])
  const [selectedUserIds, setSelectedUserIds] = useState<number[]>([])

  const [loading, setLoading] = useState(false)
  const [adminData, setAdminData] = useState<{
    currentRole?: 'admin' | 'supporter'
    stats: {
      totalUsers: number
      totalOffers: number
      totalReports: number
      pendingReports: number
      pendingTopups?: number
      totalRevenueUzs?: number
      totalSwaps?: number
      completedSwaps?: number
      totalReviews?: number
      totalChatMessages?: number
      adminsCount?: number
      supportersCount?: number
      bannedCount?: number
      genderStats: { male: number; female: number; other: number }
      activity7d?: Array<{ date: string; label: string; users: number; offers: number; swaps: number }>
    }
    users: AdminUserRow[]
    reports: ReportItem[]
    transactions?: Array<{
      id: string
      userId: number
      userName: string
      userUsername: string
      type: string
      coinsDelta: number
      amountUzs: number
      provider?: string
      paymentRef?: string
      promoCode?: string
      status: 'pending' | 'completed' | 'rejected'
      note?: string
      createdAt: string
    }>
    promoCodes?: Array<{
      code: string
      bonusCoins: number
      bonusPercent: number
      maxUses: number
      usedCount: number
      active: boolean
      description?: string
    }>
    logs?: Array<{
      id: string
      actorUsername: string
      actorRole: string
      action: string
      target: string
      details?: string
      createdAt: string
    }>
    swaps?: SwapRequest[]
    reviews?: UserReview[]
    communityMessages?: ChatMessageItem[]
    platformSettings?: {
      announcementEnabled: boolean
      announcementText: string
      maintenanceMode: boolean
      signupBonusCoins: number
      dailyClaimCoins: number
      allowRegistrations: boolean
      updatedAt: string
    }
    diagnostics?: {
      storage: {
        engine: string
        file: string
        sizeBytes: number
        ready: boolean
        tables: Record<string, number>
      }
      cache: {
        entries: number
        hits: number
        misses: number
        hitRate: number
      }
      uptimeSec: number
      nodeVersion: string
      memoryMb: number
    }
    smtp?: {
      envConfigured: boolean
      resendConfigured: boolean
      host: string
      port: number
      secure: boolean
      user: string
      hasPassword: boolean
      from: string
      enabled: boolean
      updatedAt?: string
    }
    oauth?: {
      envGoogleConfigured: boolean
      envTelegramConfigured: boolean
      googleEnabled: boolean
      googleClientId: string
      hasGoogleSecret: boolean
      telegramEnabled: boolean
      telegramBotUsername: string
      hasTelegramToken: boolean
      effectiveGoogleActive: boolean
      effectiveTelegramActive: boolean
      updatedAt?: string
    }
  } | null>(null)

  const [selectedInspectUserId, setSelectedInspectUserId] = useState<number | null>(null)
  const [pendingDeleteOfferId, setPendingDeleteOfferId] = useState<string | null>(null)
  const [customCoinDelta, setCustomCoinDelta] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [toastMsg, setToastMsg] = useState('')
  const toastPresence = usePresence(Boolean(toastMsg), 220)
  const [shownToast, setShownToast] = useState('')
  if (toastMsg && toastMsg !== shownToast) setShownToast(toastMsg)
  const toastTimerRef = useRef<number | null>(null)

  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [currentAdmin, setCurrentAdmin] = useState<AuthUser | null>(null)
  const [adminUsername, setAdminUsername] = useState('')
  const [adminPassword, setAdminPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [authLoading, setAuthLoading] = useState(false)

  // Add user / staff form state
  const [showCreateUser, setShowCreateUser] = useState(false)
  const [newName, setNewName] = useState('')
  const [newUsername, setNewUsername] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRole, setNewRole] = useState<UserRole>('supporter')
  const [newGender, setNewGender] = useState<Gender>('male')
  const [newCoins, setNewCoins] = useState('5')

  // Create promo form state
  const [promoCodeInput, setPromoCodeInput] = useState('')
  const [promoBonusCoins, setPromoBonusCoins] = useState('3')
  const [promoBonusPercent, setPromoBonusPercent] = useState('0')
  const [promoMaxUses, setPromoMaxUses] = useState('100')
  const [promoDesc, setPromoDesc] = useState('')

  // SMTP form state
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com')
  const [smtpPort, setSmtpPort] = useState('465')
  const [smtpSecure, setSmtpSecure] = useState(true)
  const [smtpUser, setSmtpUser] = useState('')
  const [smtpPass, setSmtpPass] = useState('')
  const [smtpFrom, setSmtpFrom] = useState('')
  const [smtpEnabled, setSmtpEnabled] = useState(false)
  const [testEmailTo, setTestEmailTo] = useState('')

  // OAuth (Google & Telegram) state
  const [googleEnabled, setGoogleEnabled] = useState(false)
  const [googleClientId, setGoogleClientId] = useState('')
  const [googleClientSecret, setGoogleClientSecret] = useState('')
  const [telegramEnabled, setTelegramEnabled] = useState(false)
  const [telegramBotUsername, setTelegramBotUsername] = useState('')
  const [telegramBotToken, setTelegramBotToken] = useState('')

  // Platform settings & broadcast state
  const [announcementEnabled, setAnnouncementEnabled] = useState(false)
  const [announcementText, setAnnouncementText] = useState('')
  const [signupBonusCoins, setSignupBonusCoins] = useState('5')
  const [dailyClaimCoins, setDailyClaimCoins] = useState('1')
  const [allowRegistrations, setAllowRegistrations] = useState(true)
  const [maintenanceMode, setMaintenanceMode] = useState(false)
  const [broadcastTitle, setBroadcastTitle] = useState('')
  const [broadcastBody, setBroadcastBody] = useState('')
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({})

  function showToast(message: string) {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    setToastMsg(message)
    toastTimerRef.current = window.setTimeout(() => setToastMsg(''), 3500)
  }

  function isStaffRole(user: AuthUser | null) {
    if (!user) return false
    return user.role === 'admin' || user.role === 'supporter'
  }

  const isMainAdmin = useMemo(() => {
    if (adminData?.currentRole) return adminData.currentRole === 'admin'
    return currentAdmin?.role === 'admin'
  }, [adminData?.currentRole, currentAdmin])

  useEffect(() => {
    const savedUser = localStorage.getItem('swaply_user')
    const savedToken = localStorage.getItem('swaply_token')
    if (savedUser && savedToken) {
      try {
        const user = JSON.parse(savedUser) as AuthUser
        if (isStaffRole(user)) {
          setIsLoggedIn(true)
          setCurrentAdmin(user)
        } else {
          setAuthError('Sizda admin yoki supporter huquqlari mavjud emas.')
        }
      } catch {
        handleLogoutCleanup()
      }
    }
  }, [])

  // Debounce user search input
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchUser)
      setUsersPage(1)
    }, 280)
    return () => window.clearTimeout(timer)
  }, [searchUser])

  async function login() {
    setAuthError('')
    setAuthLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminUsername.trim(), password: adminPassword }),
      })
      const data = await res.json()
      if (!res.ok) {
        setAuthError(data.error || "Foydalanuvchi nomi yoki parol noto'g'ri")
        return
      }

      const user = data.user as AuthUser
      if (!isStaffRole(user)) {
        setAuthError('Ushbu hisob admin yoki supporter huquqlariga ega emas')
        return
      }

      localStorage.setItem('swaply_token', data.token)
      localStorage.setItem('swaply_user', JSON.stringify(user))
      setCurrentAdmin(user)
      setIsLoggedIn(true)
      showToast('Boshqaruv markaziga kirildi')
    } catch {
      setAuthError('Server bilan bog‘lanishda xatolik yuz berdi')
    } finally {
      setAuthLoading(false)
    }
  }

  function handleLogoutCleanup() {
    fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
    localStorage.removeItem('swaply_token')
    localStorage.removeItem('swaply_user')
    setIsLoggedIn(false)
    setCurrentAdmin(null)
    setAdminData(null)
    setSelectedInspectUserId(null)
    setAdminUsername('')
    setAdminPassword('')
    setAuthError('')
  }

  async function loadAdminData(query = '', signal?: AbortSignal) {
    const token = typeof window !== 'undefined' ? localStorage.getItem('swaply_token') : null
    if (!token) return
    setLoading(true)
    try {
      const res = await fetch(`/api/admin?query=${encodeURIComponent(query)}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      })
      if (res.status === 401 || res.status === 403) {
        handleLogoutCleanup()
        setAuthError('Sessiya muddati tugagan yoki ruxsat yo‘q. Qaytadan kiring.')
        return
      }
      if (!res.ok) return
      const data = await res.json()
      setAdminData(data)
      if (data.smtp) {
        setSmtpHost(data.smtp.host || 'smtp.gmail.com')
        setSmtpPort(String(data.smtp.port || 465))
        setSmtpSecure(Boolean(data.smtp.secure))
        setSmtpUser(data.smtp.user || '')
        setSmtpFrom(data.smtp.from || '')
        setSmtpEnabled(Boolean(data.smtp.enabled))
      }
      if (data.oauth) {
        setGoogleEnabled(Boolean(data.oauth.googleEnabled))
        setGoogleClientId(data.oauth.googleClientId || '')
        setTelegramEnabled(Boolean(data.oauth.telegramEnabled))
        setTelegramBotUsername(data.oauth.telegramBotUsername || '')
      }
      if (data.platformSettings) {
        setAnnouncementEnabled(Boolean(data.platformSettings.announcementEnabled))
        setAnnouncementText(data.platformSettings.announcementText || '')
        setSignupBonusCoins(String(data.platformSettings.signupBonusCoins ?? 5))
        setDailyClaimCoins(String(data.platformSettings.dailyClaimCoins ?? 1))
        setAllowRegistrations(data.platformSettings.allowRegistrations !== false)
        setMaintenanceMode(Boolean(data.platformSettings.maintenanceMode))
      }
      if (data.users?.length > 0) {
        setSelectedInspectUserId((prev) =>
          prev && data.users.some((u: AdminUserRow) => u.id === prev) ? prev : data.users[0].id
        )
      } else {
        setSelectedInspectUserId(null)
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        console.error(e)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!isLoggedIn) return
    const controller = new AbortController()
    loadAdminData(debouncedQuery, controller.signal)
    return () => controller.abort()
  }, [debouncedQuery, isLoggedIn])

  async function postAdminAction(payload: Record<string, unknown>, successMessage: string) {
    const token = localStorage.getItem('swaply_token')
    if (!token) return false
    setActionBusy(true)
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        showToast(data.error || 'Amalni bajarishda xatolik')
        return false
      }
      showToast(successMessage)
      await loadAdminData(debouncedQuery)
      return true
    } catch {
      showToast('Server bilan bog‘lanishda xatolik')
      return false
    } finally {
      setActionBusy(false)
    }
  }

  async function confirmDeleteOffer() {
    if (!pendingDeleteOfferId) return
    const ok = await postAdminAction(
      { action: 'deleteOffer', offerId: pendingDeleteOfferId },
      'Taklif o‘chirildi'
    )
    if (ok) setPendingDeleteOfferId(null)
  }

  async function handleAdjustCoins(userId: number, delta: number) {
    if (!Number.isInteger(delta) || delta === 0) return
    const ok = await postAdminAction(
      { action: 'adjustCoins', userId, delta },
      `Tanga balansi yangilandi (${delta > 0 ? `+${delta}` : delta})`
    )
    if (ok) setCustomCoinDelta('')
  }

  async function handleCreateUserSubmit(e: FormEvent) {
    e.preventDefault()
    const ok = await postAdminAction(
      {
        action: 'createUser',
        name: newName,
        username: newUsername,
        email: newEmail,
        password: newPassword,
        role: newRole,
        gender: newGender,
        coins: parseInt(newCoins, 10) || 5,
      },
      `Yangi ${newRole} hisobi yaratildi`
    )
    if (ok) {
      setShowCreateUser(false)
      setNewName('')
      setNewUsername('')
      setNewEmail('')
      setNewPassword('')
      setNewCoins('5')
    }
  }

  async function handleCreatePromoSubmit(e: FormEvent) {
    e.preventDefault()
    const ok = await postAdminAction(
      {
        action: 'createPromo',
        code: promoCodeInput,
        bonusCoins: parseInt(promoBonusCoins, 10) || 0,
        bonusPercent: parseInt(promoBonusPercent, 10) || 0,
        maxUses: parseInt(promoMaxUses, 10) || 100,
        description: promoDesc,
      },
      `Promo-kod ${promoCodeInput.toUpperCase()} yaratildi`
    )
    if (ok) {
      setPromoCodeInput('')
      setPromoDesc('')
    }
  }

  function exportUsersCsv() {
    const rows = filteredUsers
    if (!rows.length) return
    const header = ['ID', 'Ism', 'Username', 'Email', 'Rol', 'Tanga', 'E‘lonlar', 'Shikoyatlar', 'Holat']
    const lines = [
      header.join(','),
      ...rows.map((u) =>
        [
          u.id,
          `"${(u.name || '').replace(/"/g, '""')}"`,
          u.username,
          u.email,
          u.role || 'user',
          u.coins ?? 0,
          u.offersCount ?? 0,
          u.reportsCount ?? 0,
          u.banned ? 'blocked' : 'active',
        ].join(',')
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `swaply-users-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
    showToast('Foydalanuvchilar CSV fayli yuklandi')
  }

  const filteredUsers = useMemo(() => {
    const list = adminData?.users || []
    if (userFilter === 'reported') return list.filter((u) => (u.reportsCount || 0) > 0)
    if (userFilter === 'staff') {
      return list.filter((u) => u.role === 'admin' || u.role === 'supporter')
    }
    if (userFilter === 'banned') return list.filter((u) => Boolean(u.banned))
    return list
  }, [adminData, userFilter])

  const paginatedUsers = useMemo(() => {
    const start = (usersPage - 1) * PAGE_SIZE
    return filteredUsers.slice(start, start + PAGE_SIZE)
  }, [filteredUsers, usersPage])

  const selectedInspectUser = useMemo(() => {
    if (!adminData?.users) return null
    return adminData.users.find((u) => u.id === selectedInspectUserId) || null
  }, [adminData, selectedInspectUserId])

  const allOffers = useMemo<AdminOffer[]>(() => {
    const users = adminData?.users || []
    const items: AdminOffer[] = []
    for (const u of users) {
      for (const o of u.offers || []) {
        items.push({
          ...o,
          userId: u.id,
          userName: u.name,
          userUsername: u.username,
        })
      }
    }
    const q = offerSearch.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (o) =>
        o.canTeach?.toLowerCase().includes(q) ||
        o.wantsToLearn?.toLowerCase().includes(q) ||
        o.category?.toLowerCase().includes(q) ||
        o.location?.toLowerCase().includes(q) ||
        o.userName?.toLowerCase().includes(q) ||
        o.userUsername?.toLowerCase().includes(q)
    )
  }, [adminData, offerSearch])

  const paginatedOffers = useMemo(() => {
    const start = (offersPage - 1) * PAGE_SIZE
    return allOffers.slice(start, start + PAGE_SIZE)
  }, [allOffers, offersPage])

  const filteredReports = useMemo(() => {
    const list = adminData?.reports || []
    if (reportFilter === 'all') return list
    return list.filter((r) => r.status === reportFilter)
  }, [adminData, reportFilter])

  const filteredTransactions = useMemo(() => {
    const list = (adminData?.transactions || []).filter((t) => t.type === 'topup')
    if (txFilter === 'all') return list
    return list.filter((t) => t.status === txFilter)
  }, [adminData, txFilter])

  const paginatedTransactions = useMemo(() => {
    const start = (txPage - 1) * PAGE_SIZE
    return filteredTransactions.slice(start, start + PAGE_SIZE)
  }, [filteredTransactions, txPage])

  const filteredSwaps = useMemo(() => {
    const list = adminData?.swaps || []
    if (swapFilter === 'all') return list
    return list.filter((s) => s.status === swapFilter)
  }, [adminData, swapFilter])

  const economyStats = useMemo(() => {
    const users = adminData?.users || []
    const totalCoins = users.reduce((sum, u) => sum + (Number(u.coins) || 0), 0)
    const avgCoins = users.length > 0 ? Math.round((totalCoins / users.length) * 10) / 10 : 0

    const categoryMap = new Map<string, number>()
    for (const u of users) {
      for (const o of u.offers || []) {
        const cat = o.category || 'Boshqa'
        categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1)
      }
    }
    const topCategories = Array.from(categoryMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)

    return { totalCoins, avgCoins, topCategories }
  }, [adminData])

  function renderAuth() {
    return (
      <div className="admin-auth-screen">
        <div className="admin-auth-card surface-card">
          <div className="admin-auth-badge">
            <Shield size={15} />
            <span>Swaply Admin Console</span>
          </div>
          <div className="admin-auth-header">
            <h1>Boshqaruv paneliga kirish</h1>
            <p>Platforma statistikasi, foydalanuvchilar, to‘lovlar va moderatsiya markazi</p>
          </div>

          {authError && <div className="admin-auth-error">{authError}</div>}

          <form
            className="admin-auth-form"
            onSubmit={(e) => {
              e.preventDefault()
              login()
            }}
          >
            <div className="admin-field">
              <label htmlFor="admin-username">Username yoki Email</label>
              <input
                className="form-control"
                id="admin-username"
                onChange={(e) => setAdminUsername(e.target.value)}
                placeholder="username yoki email"
                required
                type="text"
                value={adminUsername}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="admin-password">Parol</label>
              <input
                className="form-control"
                id="admin-password"
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Parolingiz"
                required
                type="password"
                value={adminPassword}
              />
            </div>

            <button className="button button-primary admin-submit-btn" disabled={authLoading} type="submit">
              {authLoading ? <Loader2 className="spin-icon" size={16} /> : 'Kirish'}
            </button>
          </form>

          <div className="admin-auth-back">
            <a className="admin-back-link" href={MAIN_SITE_URL}>
              <ArrowLeft size={14} /> Bosh sahifaga qaytish
            </a>
          </div>
        </div>
      </div>
    )
  }

  const navItems: Array<{
    id: AdminTab
    label: string
    group: 'main' | 'moderation' | 'system'
    icon: typeof LayoutDashboard
    badge?: number | string
    alert?: boolean
    adminOnly?: boolean
  }> = [
    { id: 'overview', group: 'main', label: 'Umumiy ko‘rinish', icon: LayoutDashboard },
    { id: 'users', group: 'main', label: 'Foydalanuvchilar', icon: Users, badge: adminData?.stats?.totalUsers ?? 0 },
    {
      id: 'payments',
      group: 'main',
      label: 'To‘lovlar va Promo',
      icon: CreditCard,
      badge: adminData?.stats?.pendingTopups || undefined,
      alert: (adminData?.stats?.pendingTopups ?? 0) > 0,
    },
    { id: 'offers', group: 'moderation', label: 'Takliflar', icon: Layers, badge: adminData?.stats?.totalOffers ?? 0 },
    {
      id: 'swaps',
      group: 'moderation',
      label: 'Almashuv va Sharhlar',
      icon: ArrowLeftRight,
      badge: adminData?.stats?.totalSwaps ?? 0,
    },
    {
      id: 'reports',
      group: 'moderation',
      label: 'Shikoyatlar',
      icon: Flag,
      badge: adminData?.stats?.pendingReports || undefined,
      alert: (adminData?.stats?.pendingReports ?? 0) > 0,
    },
    { id: 'chat', group: 'moderation', label: 'Chat moderatsiyasi', icon: MessageSquare },
    {
      id: 'logs',
      group: 'system',
      label: 'Audit Loglar',
      icon: History,
      badge: adminData?.logs?.length || undefined,
    },
    {
      id: 'smtp',
      group: 'system',
      label: 'SMTP va Pochta',
      icon: Mail,
      badge: adminData?.smtp?.enabled || adminData?.smtp?.resendConfigured ? 'ON' : 'OFF',
      alert: !(adminData?.smtp?.enabled || adminData?.smtp?.resendConfigured),
      adminOnly: true,
    },
    {
      id: 'oauth',
      group: 'system',
      label: 'Google & Telegram',
      icon: KeyRound,
      badge:
        adminData?.oauth?.effectiveGoogleActive || adminData?.oauth?.effectiveTelegramActive
          ? 'ON'
          : 'OFF',
      adminOnly: true,
    },
    {
      id: 'system',
      group: 'system',
      label: 'Tizim va Kesh',
      icon: Settings,
      adminOnly: true,
    },
  ]

  const navGroups: Array<{ id: 'main' | 'moderation' | 'system'; title: string }> = [
    { id: 'main', title: 'Asosiy' },
    { id: 'moderation', title: 'Moderatsiya' },
    { id: 'system', title: 'Tizim' },
  ]

  function handleSelectTab(nextTab: AdminTab) {
    setTab(nextTab)
    setMobileNavOpen(false)
  }

  function renderDashboard() {
    const totalUsers = adminData?.stats?.totalUsers || 0
    const male = adminData?.stats?.genderStats?.male || 0
    const female = adminData?.stats?.genderStats?.female || 0
    const other = adminData?.stats?.genderStats?.other || 0
    const malePct = totalUsers ? Math.round((male / totalUsers) * 100) : 0
    const femalePct = totalUsers ? Math.round((female / totalUsers) * 100) : 0
    const otherPct = totalUsers ? Math.max(0, 100 - malePct - femalePct) : 0

    const activity = adminData?.stats?.activity7d || []
    const maxActivityVal = Math.max(
      1,
      ...activity.map((d) => Math.max(d.users, d.offers, d.swaps))
    )

    const userTotalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE))
    const offerTotalPages = Math.max(1, Math.ceil(allOffers.length / PAGE_SIZE))
    const txTotalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE))
    const swapsTotalPages = Math.max(1, Math.ceil(filteredSwaps.length / PAGE_SIZE))

    const cleanLogSearch = logSearch.trim().toLowerCase()
    const filteredLogs = (adminData?.logs || []).filter((l) => {
      if (!cleanLogSearch) return true
      return `${l.action} ${l.actorUsername} ${l.target} ${l.details || ''}`
        .toLowerCase()
        .includes(cleanLogSearch)
    })
    const logsTotalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE))

    return (
      <div className={`admin-console-shell ${sidebarCollapsed ? 'is-collapsed' : ''}`}>
        {mobileNavOpen && (
          <div
            aria-hidden="true"
            className="admin-mobile-backdrop"
            onClick={() => setMobileNavOpen(false)}
          />
        )}

        <aside className={`admin-sidebar surface-card ${mobileNavOpen ? 'is-mobile-open' : ''}`}>
          <div className="admin-sidebar-head">
            {!sidebarCollapsed && (
              <Link className="admin-sidebar-brand" href="/">
                <span className="admin-brand-mark">
                  <Shield size={16} />
                </span>
                <div>
                  <strong>Swaply Console</strong>
                  <span>{isMainAdmin ? 'Super Admin' : 'Moderator'}</span>
                </div>
              </Link>
            )}
            <button
              aria-label={sidebarCollapsed ? 'Menyuni kengaytirish' : 'Menyuni yig‘ish'}
              className="admin-collapse-btn admin-desktop-collapse"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? 'Menyuni kengaytirish' : 'Menyuni yig‘ish'}
              type="button"
            >
              {sidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
            <button
              aria-label="Menyuni yopish"
              className="admin-collapse-btn admin-mobile-close"
              onClick={() => setMobileNavOpen(false)}
              type="button"
            >
              <X size={16} />
            </button>
          </div>

          <nav aria-label="Admin bo‘limlari" className="admin-sidebar-nav">
            {navGroups.map((group) => {
              const items = navItems.filter(
                (item) => item.group === group.id && (!item.adminOnly || isMainAdmin)
              )
              if (items.length === 0) return null
              return (
                <div className="admin-nav-group" key={group.id}>
                  {!sidebarCollapsed && <span className="admin-nav-group-label">{group.title}</span>}
                  {items.map((item) => {
                    const Icon = item.icon
                    return (
                      <button
                        className={`admin-nav-item ${tab === item.id ? 'active' : ''}`}
                        key={item.id}
                        onClick={() => handleSelectTab(item.id)}
                        title={item.label}
                        type="button"
                      >
                        <Icon size={16} />
                        {!sidebarCollapsed && <span className="admin-nav-label">{item.label}</span>}
                        {!sidebarCollapsed && item.badge !== undefined && (
                          <span className={`admin-nav-badge ${item.alert ? 'is-alert' : ''}`}>
                            {item.badge}
                          </span>
                        )}
                        {sidebarCollapsed && item.alert && <span className="admin-nav-dot" />}
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </nav>

          <div className="admin-sidebar-foot">
            <a className="admin-nav-item" href={MAIN_SITE_URL} title="Asosiy sayt">
              <ArrowLeft size={15} />
              {!sidebarCollapsed && <span className="admin-nav-label">Asosiy sayt</span>}
            </a>
            <button
              className="admin-nav-item is-danger"
              onClick={() => {
                handleLogoutCleanup()
                showToast('Admin paneldan chiqildi')
              }}
              title="Chiqish"
              type="button"
            >
              <LogOut size={15} />
              {!sidebarCollapsed && <span className="admin-nav-label">Chiqish</span>}
            </button>
          </div>
        </aside>

        <div className="admin-workspace">
          <header className="admin-topbar surface-card">
            <div className="admin-topbar-left">
              <button
                aria-label="Menyuni ochish"
                className="admin-mobile-menu-btn"
                onClick={() => setMobileNavOpen(true)}
                type="button"
              >
                <Menu size={17} />
              </button>
              <div className="admin-breadcrumb">
                <span>Console</span>
                <ChevronRight size={13} />
                <strong>{navItems.find((n) => n.id === tab)?.label}</strong>
              </div>
              {currentAdmin && (
                <span className="admin-whoami-pill">
                  @{currentAdmin.username} ({isMainAdmin ? 'Admin' : 'Supporter'})
                </span>
              )}
            </div>

            <div className="admin-topbar-right">
              {adminData?.diagnostics?.storage && (
                <span className="admin-sql-pill" title="SQLite bazasi">
                  <Database size={13} /> SQLite ·{' '}
                  {Math.max(1, Math.round(adminData.diagnostics.storage.sizeBytes / 1024))} KB
                </span>
              )}
              <button
                className="admin-action-pill"
                disabled={loading}
                onClick={() => loadAdminData(debouncedQuery)}
                type="button"
              >
                <RefreshCw className={loading ? 'spin-icon' : ''} size={14} />
                <span className="admin-btn-hide-xs">Yangilash</span>
              </button>
            </div>
          </header>

          {loading && !adminData ? (
            <div className="admin-loading-box surface-card">
              <Loader2 className="spin-icon" size={24} />
              <span>Ma&apos;lumotlar yuklanmoqda...</span>
            </div>
          ) : (
            <main className="admin-main-content">
              {tab === 'overview' && adminData && (
                <div className="admin-overview-layout">
                  <div className="admin-kpi-grid">
                    <div className="admin-kpi-card surface-card">
                      <div className="kpi-head">
                        <span>Foydalanuvchilar</span>
                        <Users size={16} />
                      </div>
                      <strong className="kpi-value tabular-nums">{adminData.stats.totalUsers}</strong>
                      <span className="kpi-sub">
                        Admin: {adminData.stats.adminsCount ?? 1} · Supporter: {adminData.stats.supportersCount ?? 0} · Blok: {adminData.stats.bannedCount ?? 0}
                      </span>
                    </div>

                    <div className="admin-kpi-card surface-card">
                      <div className="kpi-head">
                        <span>Tasdiqlangan daromad</span>
                        <CreditCard size={16} />
                      </div>
                      <strong className="kpi-value tabular-nums">
                        {(adminData.stats.totalRevenueUzs ?? 0).toLocaleString()} <small>UZS</small>
                      </strong>
                      <span className="kpi-sub">
                        Kutilayotgan cheklar: <strong>{adminData.stats.pendingTopups ?? 0}</strong> ta
                      </span>
                    </div>

                    <div className="admin-kpi-card surface-card">
                      <div className="kpi-head">
                        <span>Tanga aylanmasi</span>
                        <Coins size={16} />
                      </div>
                      <strong className="kpi-value tabular-nums">{economyStats.totalCoins}</strong>
                      <span className="kpi-sub">
                        O&apos;rtacha balans: {economyStats.avgCoins} tanga (1 tanga = 1,000 UZS)
                      </span>
                    </div>

                    <div className="admin-kpi-card surface-card">
                      <div className="kpi-head">
                        <span>Barter va Moderatsiya</span>
                        <Activity size={16} />
                      </div>
                      <strong className="kpi-value tabular-nums">
                        {adminData.stats.completedSwaps ?? 0} / {adminData.stats.totalOffers}
                      </strong>
                      <span className="kpi-sub">
                        Yakunlangan barter / Faol e&apos;lon · Ochiq shikoyat: {adminData.stats.pendingReports}
                      </span>
                    </div>
                  </div>

                  <div className="admin-analytics-grid">
                    <section className="admin-panel-card surface-card">
                      <div className="panel-card-header">
                        <h3>
                          <TrendingUp size={16} /> So&apos;nggi 7 kunlik faollik
                        </h3>
                        <div className="chart-legend">
                          <span className="legend-dot users">A&apos;zolar</span>
                          <span className="legend-dot offers">Takliflar</span>
                          <span className="legend-dot swaps">Barterlar</span>
                        </div>
                      </div>
                      <div className="admin-7d-chart">
                        {activity.map((day) => (
                          <div className="chart-day-col" key={day.date}>
                            <div className="chart-bars-pair">
                              <div
                                className="chart-bar users"
                                style={{ height: `${Math.max(6, (day.users / maxActivityVal) * 100)}%` }}
                                title={`${day.date}: ${day.users} foydalanuvchi`}
                              />
                              <div
                                className="chart-bar offers"
                                style={{ height: `${Math.max(6, (day.offers / maxActivityVal) * 100)}%` }}
                                title={`${day.date}: ${day.offers} taklif`}
                              />
                              <div
                                className="chart-bar swaps"
                                style={{ height: `${Math.max(6, (day.swaps / maxActivityVal) * 100)}%` }}
                                title={`${day.date}: ${day.swaps} almashuv`}
                              />
                            </div>
                            <span className="chart-day-label">{day.label}</span>
                          </div>
                        ))}
                      </div>
                    </section>

                    <section className="admin-panel-card surface-card">
                      <div className="panel-card-header">
                        <h3>
                          <Layers size={16} /> Yo&apos;nalishlar bo&apos;yicha ulush
                        </h3>
                      </div>
                      {economyStats.topCategories.length === 0 ? (
                        <p className="panel-empty">Hali takliflar mavjud emas.</p>
                      ) : (
                        <div className="category-bars">
                          {economyStats.topCategories.map(([cat, count]) => {
                            const pct = adminData.stats.totalOffers
                              ? Math.round((count / adminData.stats.totalOffers) * 100)
                              : 0
                            return (
                              <div className="category-bar-row" key={cat}>
                                <div className="category-bar-label">
                                  <span>{cat}</span>
                                  <strong className="tabular-nums">
                                    {count} ({pct}%)
                                  </strong>
                                </div>
                                <div className="category-bar-track">
                                  <div className="category-bar-fill" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}

                      <div className="gender-breakdown" style={{ marginTop: 18 }}>
                        <div className="gender-row">
                          <span>Erkaklar</span>
                          <div className="category-bar-track">
                            <div className="category-bar-fill male" style={{ width: `${malePct}%` }} />
                          </div>
                          <strong className="tabular-nums">{malePct}%</strong>
                        </div>
                        <div className="gender-row">
                          <span>Ayollar</span>
                          <div className="category-bar-track">
                            <div className="category-bar-fill female" style={{ width: `${femalePct}%` }} />
                          </div>
                          <strong className="tabular-nums">{femalePct}%</strong>
                        </div>
                        <div className="gender-row">
                          <span>Belgilanmagan</span>
                          <div className="category-bar-track">
                            <div className="category-bar-fill other" style={{ width: `${otherPct}%` }} />
                          </div>
                          <strong className="tabular-nums">{otherPct}%</strong>
                        </div>
                      </div>
                    </section>
                  </div>

                  <section className="admin-panel-card surface-card" style={{ marginTop: 16 }}>
                    <div className="panel-card-header">
                      <h3>
                        <History size={16} /> Audit Log (Boshqaruv harakatlari)
                      </h3>
                    </div>
                    {(adminData.logs || []).length === 0 ? (
                      <p className="panel-empty">Hali boshqaruv harakatlari qayd etilmagan.</p>
                    ) : (
                      <div className="admin-table-wrap">
                        <table className="admin-data-table">
                          <thead>
                            <tr>
                              <th>Amal</th>
                              <th>Mas&apos;ul</th>
                              <th>Obyekt</th>
                              <th>Tafsilot</th>
                              <th>Vaqt</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(adminData.logs || []).slice(0, 12).map((log) => (
                              <tr key={log.id}>
                                <td><strong>{log.action}</strong></td>
                                <td>@{log.actorUsername} ({log.actorRole})</td>
                                <td>{log.target}</td>
                                <td>{log.details || '-'}</td>
                                <td className="tabular-nums">{new Date(log.createdAt).toLocaleString('uz-UZ')}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {tab === 'users' && adminData && (
                <div className="admin-users-manager">
                  <div className="admin-users-toolbar">
                    <div className="admin-user-search-bar">
                      <Search size={15} />
                      <input
                        className="form-control"
                        onChange={(e) => setSearchUser(e.target.value)}
                        placeholder="Qidirish (@username, ism, email)..."
                        value={searchUser}
                      />
                    </div>

                    <div className="admin-filter-pills">
                      {[
                        { id: 'all', label: 'Barchasi' },
                        { id: 'staff', label: 'Jamoa' },
                        { id: 'reported', label: 'Shikoyatli' },
                        { id: 'banned', label: 'Bloklangan' },
                      ].map((f) => (
                        <button
                          className={`admin-filter-pill ${userFilter === f.id ? 'active' : ''}`}
                          key={f.id}
                          onClick={() => {
                            setUserFilter(f.id as typeof userFilter)
                            setUsersPage(1)
                          }}
                          type="button"
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>

                    <div className="admin-toolbar-right">
                      <button className="admin-action-pill" onClick={exportUsersCsv} type="button">
                        <Download size={14} />
                        <span>CSV</span>
                      </button>
                      {isMainAdmin && (
                        <button
                          className="button button-primary"
                          onClick={() => setShowCreateUser((v) => !v)}
                          type="button"
                        >
                          {showCreateUser ? <X size={15} /> : <UserPlus size={15} />}
                          <span>{showCreateUser ? 'Yopish' : 'Yangi xodim / user'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isMainAdmin && selectedUserIds.length > 0 && (
                    <div className="admin-bulk-bar surface-card">
                      <span>{selectedUserIds.length} ta foydalanuvchi tanlandi</span>
                      <div className="report-actions">
                        <button
                          className="admin-action-pill danger"
                          disabled={actionBusy}
                          onClick={async () => {
                            const ok = await postAdminAction(
                              { action: 'bulkBanUsers', userIds: selectedUserIds, banned: true },
                              'Tanlangan foydalanuvchilar bloklandi'
                            )
                            if (ok) setSelectedUserIds([])
                          }}
                          type="button"
                        >
                          <Ban size={13} /> Bloklash
                        </button>
                        <button
                          className="admin-action-pill"
                          disabled={actionBusy}
                          onClick={async () => {
                            const ok = await postAdminAction(
                              { action: 'bulkBanUsers', userIds: selectedUserIds, banned: false },
                              'Blokdan chiqarildi'
                            )
                            if (ok) setSelectedUserIds([])
                          }}
                          type="button"
                        >
                          Blokdan chiqarish
                        </button>
                        <button
                          className="admin-action-pill"
                          onClick={() => setSelectedUserIds([])}
                          type="button"
                        >
                          Bekor
                        </button>
                      </div>
                    </div>
                  )}

                  {showCreateUser && isMainAdmin && (
                    <form className="admin-create-user-card surface-card" onSubmit={handleCreateUserSubmit}>
                      <div className="create-user-header">
                        <h3>
                          <UserPlus size={16} /> Yangi Foydalanuvchi yoki Moderator qo‘shish
                        </h3>
                      </div>
                      <div className="create-user-grid">
                        <div className="admin-field">
                          <label>To‘liq ism</label>
                          <input
                            className="form-control"
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="Dilshod Karimov"
                            required
                            value={newName}
                          />
                        </div>
                        <div className="admin-field">
                          <label>Username</label>
                          <input
                            className="form-control"
                            onChange={(e) => setNewUsername(e.target.value)}
                            placeholder="dilshod_supporter"
                            required
                            value={newUsername}
                          />
                        </div>
                        <div className="admin-field">
                          <label>Email</label>
                          <input
                            className="form-control"
                            onChange={(e) => setNewEmail(e.target.value)}
                            placeholder="dilshod@swaply.uz"
                            required
                            type="email"
                            value={newEmail}
                          />
                        </div>
                        <div className="admin-field">
                          <label>Parol (min 6 belgi)</label>
                          <input
                            className="form-control"
                            onChange={(e) => setNewPassword(e.target.value)}
                            required
                            type="password"
                            value={newPassword}
                          />
                        </div>
                        <div className="admin-field">
                          <label>Rol</label>
                          <select
                            className="form-control form-select"
                            onChange={(e) => setNewRole(e.target.value as UserRole)}
                            value={newRole}
                          >
                            <option value="supporter">Supporter (Moderator)</option>
                            <option value="admin">Admin</option>
                            <option value="user">Oddiy Foydalanuvchi</option>
                          </select>
                        </div>
                        <div className="admin-field">
                          <label>Jins</label>
                          <select
                            className="form-control form-select"
                            onChange={(e) => setNewGender(e.target.value as Gender)}
                            value={newGender}
                          >
                            <option value="male">Erkak</option>
                            <option value="female">Ayol</option>
                            <option value="other">Boshqa</option>
                          </select>
                        </div>
                        <div className="admin-field">
                          <label>Boshlang‘ich tanga</label>
                          <input
                            className="form-control"
                            onChange={(e) => setNewCoins(e.target.value)}
                            type="number"
                            value={newCoins}
                          />
                        </div>
                      </div>
                      <div className="create-user-actions">
                        <button className="button button-primary" disabled={actionBusy} type="submit">
                          {actionBusy ? <Loader2 className="spin-icon" size={14} /> : 'Saqlash'}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="admin-users-split">
                    <div className="admin-users-list surface-card">
                      {paginatedUsers.length === 0 ? (
                        <div className="panel-empty">Foydalanuvchi topilmadi</div>
                      ) : (
                        <>
                          {paginatedUsers.map((u) => (
                            <div
                              className={`admin-user-row ${selectedInspectUser?.id === u.id ? 'active' : ''}`}
                              key={u.id}
                            >
                              {isMainAdmin && (
                                <input
                                  aria-label={`${u.name} ni tanlash`}
                                  checked={selectedUserIds.includes(u.id)}
                                  onChange={(e) => {
                                    setSelectedUserIds((prev) =>
                                      e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                                    )
                                  }}
                                  type="checkbox"
                                />
                              )}
                              <button
                                className="admin-user-row-btn"
                                onClick={() => setSelectedInspectUserId(u.id)}
                                type="button"
                              >
                                <img
                                  alt=""
                                  className="admin-row-avatar"
                                  onError={(e) => {
                                    e.currentTarget.src = '/placeholder-user.jpg'
                                  }}
                                  src={u.avatar || '/placeholder-user.jpg'}
                                />
                                <div className="admin-row-info">
                                  <strong>
                                    {u.name} {u.banned && <span className="banned-tag">BLOK</span>}
                                  </strong>
                                  <span>
                                    @{u.username} · {u.role || 'user'}
                                  </span>
                                </div>
                                <div className="admin-row-badges">
                                  {(u.reportsCount || 0) > 0 && (
                                    <span className="admin-row-warn" title="Shikoyatlar soni">
                                      <AlertTriangle size={11} /> {u.reportsCount}
                                    </span>
                                  )}
                                  <span className="admin-row-coins tabular-nums">{u.coins ?? 0}</span>
                                  <span className="admin-row-offers-count tabular-nums">{u.offersCount}</span>
                                </div>
                              </button>
                            </div>
                          ))}

                          {userTotalPages > 1 && (
                            <div className="admin-pagination">
                              <button
                                disabled={usersPage <= 1}
                                onClick={() => setUsersPage((p) => Math.max(1, p - 1))}
                                type="button"
                              >
                                <ChevronLeft size={14} />
                              </button>
                              <span className="tabular-nums">
                                {usersPage} / {userTotalPages}
                              </span>
                              <button
                                disabled={usersPage >= userTotalPages}
                                onClick={() => setUsersPage((p) => Math.min(userTotalPages, p + 1))}
                                type="button"
                              >
                                <ChevronRight size={14} />
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div className="admin-user-inspector surface-card">
                      {selectedInspectUser ? (
                        <div className="inspector-card">
                          <div className="inspector-header">
                            <img
                              alt=""
                              className="inspector-avatar"
                              onError={(e) => {
                                e.currentTarget.src = '/placeholder-user.jpg'
                              }}
                              src={selectedInspectUser.avatar || '/placeholder-user.jpg'}
                            />
                            <div>
                              <h3>
                                {selectedInspectUser.name}{' '}
                                {selectedInspectUser.verified && (
                                  <BadgeCheck className="inline-verified" size={16} />
                                )}
                              </h3>
                              <div className="inspector-username">@{selectedInspectUser.username}</div>
                              <div className="inspector-badge-row">
                                <span className="inspector-gender">
                                  {selectedInspectUser.gender === 'male'
                                    ? 'Erkak'
                                    : selectedInspectUser.gender === 'female'
                                      ? 'Ayol'
                                      : 'Boshqa'}
                                </span>
                                <span className="inspector-coins tabular-nums">
                                  {selectedInspectUser.coins ?? 0} tanga
                                </span>
                                <span className={`inspector-role-badge role-${selectedInspectUser.role || 'user'}`}>
                                  {selectedInspectUser.role || 'user'}
                                </span>
                                {selectedInspectUser.banned && (
                                  <span className="banned-tag">Bloklangan</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="inspector-contacts">
                            <div>Email: <strong>{selectedInspectUser.email}</strong></div>
                            {selectedInspectUser.phone && <div>Tel: <strong>{selectedInspectUser.phone}</strong></div>}
                            {selectedInspectUser.telegram && <div>Telegram: <strong>{selectedInspectUser.telegram}</strong></div>}
                            {selectedInspectUser.whatsapp && <div>WhatsApp: <strong>{selectedInspectUser.whatsapp}</strong></div>}
                          </div>

                          <div className="inspector-moderation-row">
                            <button
                              className="admin-action-pill"
                              disabled={actionBusy}
                              onClick={() =>
                                postAdminAction(
                                  { action: 'toggleVerified', userId: selectedInspectUser.id },
                                  selectedInspectUser.verified ? 'Tasdiqlash bekor qilindi' : 'Tasdiqlandi'
                                )
                              }
                              type="button"
                            >
                              <BadgeCheck size={14} />
                              <span>{selectedInspectUser.verified ? 'Tasdiqni olish' : 'Tasdiqlash'}</span>
                            </button>

                            {isMainAdmin && (
                              <>
                                <select
                                  className="form-control form-select inspector-role-select"
                                  disabled={actionBusy}
                                  onChange={(e) =>
                                    postAdminAction(
                                      {
                                        action: 'updateRole',
                                        userId: selectedInspectUser.id,
                                        role: e.target.value,
                                      },
                                      `Rol ${e.target.value} ga o‘zgartirildi`
                                    )
                                  }
                                  value={selectedInspectUser.role || 'user'}
                                >
                                  <option value="user">Rol: User</option>
                                  <option value="supporter">Rol: Supporter</option>
                                  <option value="admin">Rol: Admin</option>
                                </select>

                                <button
                                  className={`admin-action-pill ${selectedInspectUser.banned ? '' : 'danger'}`}
                                  disabled={actionBusy}
                                  onClick={() =>
                                    postAdminAction(
                                      { action: 'toggleBanned', userId: selectedInspectUser.id },
                                      selectedInspectUser.banned ? 'Blokdan chiqarildi' : 'Bloklandi'
                                    )
                                  }
                                  type="button"
                                >
                                  <Ban size={14} />
                                  <span>{selectedInspectUser.banned ? 'Blokdan chiqarish' : 'Bloklash'}</span>
                                </button>
                              </>
                            )}
                          </div>

                          {isMainAdmin && (
                            <div className="inspector-coin-manager">
                              <h4>
                                <Coins size={14} /> Tanga balansini tuzatish
                              </h4>
                              <div className="coin-quick-buttons">
                                {[-5, -1, 1, 5, 10].map((delta) => (
                                  <button
                                    className={`coin-delta-btn ${delta > 0 ? 'plus' : 'minus'}`}
                                    disabled={actionBusy}
                                    key={delta}
                                    onClick={() => handleAdjustCoins(selectedInspectUser.id, delta)}
                                    type="button"
                                  >
                                    {delta > 0 ? `+${delta}` : delta}
                                  </button>
                                ))}
                              </div>
                              <form
                                className="coin-custom-form"
                                onSubmit={(e) => {
                                  e.preventDefault()
                                  const parsed = parseInt(customCoinDelta, 10)
                                  if (!Number.isNaN(parsed) && parsed !== 0) {
                                    handleAdjustCoins(selectedInspectUser.id, parsed)
                                  }
                                }}
                              >
                                <input
                                  className="form-control"
                                  onChange={(e) => setCustomCoinDelta(e.target.value)}
                                  placeholder="Masalan: 20 yoki -3"
                                  type="number"
                                  value={customCoinDelta}
                                />
                                <button className="button button-primary" disabled={actionBusy} type="submit">
                                  Qo&apos;llash
                                </button>
                              </form>
                            </div>
                          )}

                          <div className="inspector-offers-section">
                            <h4>
                              E&apos;lonlari ({selectedInspectUser.offers?.length || 0})
                            </h4>
                            {!selectedInspectUser.offers?.length ? (
                              <div className="no-offers-msg">Taklif joylamagan.</div>
                            ) : (
                              <div className="inspector-offers-list">
                                {selectedInspectUser.offers.map((offer) => (
                                  <div className="inspector-offer-item" key={offer.id}>
                                    <div className="inspector-offer-meta">
                                      <strong>{offer.canTeach}</strong> / <span>{offer.wantsToLearn}</span>
                                      <small className="offer-loc">
                                        {offer.category || 'Umumiy'} · {offer.location || 'Toshkent'}
                                      </small>
                                    </div>
                                    <button
                                      className="admin-delete-offer-btn"
                                      onClick={() => setPendingDeleteOfferId(offer.id)}
                                      title="E'lonni o'chirish"
                                      type="button"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="select-user-prompt">
                          Foydalanuvchini tanlang
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {tab === 'payments' && adminData && (
                <div className="admin-payments-layout">
                  <section className="admin-panel-card surface-card">
                    <div className="panel-card-header" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <h3>
                        <CreditCard size={16} /> Tanga to‘ldirish so‘rovlari
                      </h3>
                      <div className="admin-filter-pills" style={{ marginBottom: 0 }}>
                        {[
                          { id: 'all', label: 'Barchasi' },
                          { id: 'pending', label: 'Kutilmoqda' },
                          { id: 'completed', label: 'Tasdiqlangan' },
                          { id: 'rejected', label: 'Rad etilgan' },
                        ].map((f) => (
                          <button
                            className={`admin-filter-pill ${txFilter === f.id ? 'active' : ''}`}
                            key={f.id}
                            onClick={() => {
                              setTxFilter(f.id as typeof txFilter)
                              setTxPage(1)
                            }}
                            type="button"
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {paginatedTransactions.length === 0 ? (
                      <div className="panel-empty">To‘lov so‘rovlari mavjud emas.</div>
                    ) : (
                      <>
                        <div className="admin-table-wrap">
                          <table className="admin-data-table">
                            <thead>
                              <tr>
                                <th>Buyurtma</th>
                                <th>Foydalanuvchi</th>
                                <th>Summa</th>
                                <th>Tanga</th>
                                <th>Tizim / Chek</th>
                                <th>Holat</th>
                                <th>Amal</th>
                              </tr>
                            </thead>
                            <tbody>
                              {paginatedTransactions.map((tx) => (
                                <tr key={tx.id}>
                                  <td><code>{tx.id}</code></td>
                                  <td>{tx.userName} (@{tx.userUsername})</td>
                                  <td className="tabular-nums">{(tx.amountUzs || 0).toLocaleString()} UZS</td>
                                  <td className="tabular-nums">+{tx.coinsDelta}</td>
                                  <td>
                                    {(tx.provider || '').toUpperCase()} · <code>{tx.paymentRef}</code>
                                    {tx.promoCode ? ` (${tx.promoCode})` : ''}
                                  </td>
                                  <td>
                                    <span className={`tx-status ${tx.status}`}>
                                      {tx.status === 'pending'
                                        ? 'Kutilmoqda'
                                        : tx.status === 'completed'
                                          ? 'Tasdiqlandi'
                                          : 'Rad etildi'}
                                    </span>
                                  </td>
                                  <td>
                                    {tx.status === 'pending' && isMainAdmin ? (
                                      <div className="report-actions">
                                        <button
                                          className="button button-primary"
                                          disabled={actionBusy}
                                          onClick={() =>
                                            postAdminAction(
                                              { action: 'reviewTransaction', txId: tx.id, decision: 'completed' },
                                              `To‘lov ${tx.id} tasdiqlandi`
                                            )
                                          }
                                          style={{ minHeight: 30, padding: '0 10px', fontSize: 11 }}
                                          type="button"
                                        >
                                          <Check size={12} /> Tasdiqlash
                                        </button>
                                        <button
                                          className="admin-action-pill danger"
                                          disabled={actionBusy}
                                          onClick={() =>
                                            postAdminAction(
                                              { action: 'reviewTransaction', txId: tx.id, decision: 'rejected' },
                                              `To‘lov ${tx.id} rad etildi`
                                            )
                                          }
                                          type="button"
                                        >
                                          Rad etish
                                        </button>
                                      </div>
                                    ) : (
                                      <span style={{ opacity: 0.55 }}>-</span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {txTotalPages > 1 && (
                          <div className="admin-pagination">
                            <button disabled={txPage <= 1} onClick={() => setTxPage((p) => p - 1)} type="button">
                              <ChevronLeft size={14} />
                            </button>
                            <span className="tabular-nums">{txPage} / {txTotalPages}</span>
                            <button disabled={txPage >= txTotalPages} onClick={() => setTxPage((p) => p + 1)} type="button">
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </section>

                  <section className="admin-panel-card surface-card">
                    <div className="panel-card-header">
                      <h3>
                        <Tag size={16} /> Promo-kodlar
                      </h3>
                    </div>

                    {isMainAdmin && (
                      <form className="admin-promo-form" onSubmit={handleCreatePromoSubmit}>
                        <input
                          className="form-control"
                          onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                          placeholder="Kod (BAHOR25)"
                          required
                          value={promoCodeInput}
                        />
                        <input
                          className="form-control"
                          onChange={(e) => setPromoBonusCoins(e.target.value)}
                          placeholder="+Tanga"
                          type="number"
                          value={promoBonusCoins}
                        />
                        <input
                          className="form-control"
                          onChange={(e) => setPromoBonusPercent(e.target.value)}
                          placeholder="+Foiz %"
                          type="number"
                          value={promoBonusPercent}
                        />
                        <input
                          className="form-control"
                          onChange={(e) => setPromoMaxUses(e.target.value)}
                          placeholder="Limit"
                          type="number"
                          value={promoMaxUses}
                        />
                        <input
                          className="form-control"
                          onChange={(e) => setPromoDesc(e.target.value)}
                          placeholder="Izoh"
                          value={promoDesc}
                        />
                        <button className="button button-primary" disabled={actionBusy} type="submit">
                          Qo‘shish
                        </button>
                      </form>
                    )}

                    <div className="admin-promo-list">
                      {(adminData.promoCodes || []).map((p) => (
                        <div className="admin-promo-row" key={p.code}>
                          <div>
                            <strong>{p.code}</strong>
                            <span>
                              {p.bonusCoins > 0 ? `+${p.bonusCoins} tanga` : ''}{' '}
                              {p.bonusPercent > 0 ? `+${p.bonusPercent}%` : ''} · Ishlatildi: {p.usedCount}/{p.maxUses}
                              {p.description ? ` · ${p.description}` : ''}
                            </span>
                          </div>
                          {isMainAdmin && (
                            <div className="report-actions">
                              <button
                                className="admin-action-pill"
                                onClick={() =>
                                  postAdminAction(
                                    { action: 'togglePromo', code: p.code },
                                    `${p.code} holati yangilandi`
                                  )
                                }
                                type="button"
                              >
                                {p.active ? 'To‘xtatish' : 'Yoqish'}
                              </button>
                              <button
                                className="admin-delete-offer-btn"
                                onClick={() =>
                                  postAdminAction(
                                    { action: 'deletePromo', code: p.code },
                                    `${p.code} o‘chirildi`
                                  )
                                }
                                type="button"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {tab === 'offers' && adminData && (
                <div className="admin-offers-manager">
                  <div className="admin-users-toolbar">
                    <div className="admin-user-search-bar" style={{ flex: 1 }}>
                      <Search size={15} />
                      <input
                        className="form-control"
                        onChange={(e) => {
                          setOfferSearch(e.target.value)
                          setOffersPage(1)
                        }}
                        placeholder="Takliflarni qidirish (ko'nikma, yo'nalish, shahar, muallif)..."
                        value={offerSearch}
                      />
                    </div>
                  </div>

                  {selectedOfferIds.length > 0 && (
                    <div className="admin-bulk-bar surface-card">
                      <span>{selectedOfferIds.length} ta taklif tanlandi</span>
                      <div className="report-actions">
                        <button
                          className="admin-action-pill danger"
                          disabled={actionBusy}
                          onClick={async () => {
                            const ok = await postAdminAction(
                              { action: 'bulkDeleteOffers', offerIds: selectedOfferIds },
                              'Tanlangan takliflar o‘chirildi'
                            )
                            if (ok) setSelectedOfferIds([])
                          }}
                          type="button"
                        >
                          <Trash2 size={13} /> O‘chirish
                        </button>
                        <button
                          className="admin-action-pill"
                          onClick={() => setSelectedOfferIds([])}
                          type="button"
                        >
                          Bekor
                        </button>
                      </div>
                    </div>
                  )}

                  {paginatedOffers.length === 0 ? (
                    <div className="admin-empty-card surface-card">Hech qanday taklif topilmadi.</div>
                  ) : (
                    <section className="admin-panel-card surface-card">
                      <div className="admin-table-wrap">
                        <table className="admin-data-table">
                          <thead>
                            <tr>
                              <th style={{ width: 32 }} />
                              <th>O&apos;rgatadi</th>
                              <th>O&apos;rganmoqchi</th>
                              <th>Yo&apos;nalish</th>
                              <th>Muallif</th>
                              <th>Hudud</th>
                              <th>Amal</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paginatedOffers.map((offer) => (
                              <tr key={offer.id}>
                                <td>
                                  <input
                                    aria-label={`${offer.canTeach} tanlash`}
                                    checked={selectedOfferIds.includes(offer.id)}
                                    onChange={(e) => {
                                      setSelectedOfferIds((prev) =>
                                        e.target.checked
                                          ? [...prev, offer.id]
                                          : prev.filter((id) => id !== offer.id)
                                      )
                                    }}
                                    type="checkbox"
                                  />
                                </td>
                                <td><strong>{offer.canTeach}</strong></td>
                                <td>{offer.wantsToLearn}</td>
                                <td><span className="admin-offer-cat">{offer.category || 'Umumiy'}</span></td>
                                <td>{offer.userName} (@{offer.userUsername})</td>
                                <td>{offer.location || 'Toshkent'}</td>
                                <td>
                                  <button
                                    className="admin-delete-offer-btn"
                                    onClick={() => setPendingDeleteOfferId(offer.id)}
                                    title="Taklifni o'chirish"
                                    type="button"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {offerTotalPages > 1 && (
                        <div className="admin-pagination">
                          <button disabled={offersPage <= 1} onClick={() => setOffersPage((p) => p - 1)} type="button">
                            <ChevronLeft size={14} />
                          </button>
                          <span className="tabular-nums">{offersPage} / {offerTotalPages}</span>
                          <button disabled={offersPage >= offerTotalPages} onClick={() => setOffersPage((p) => p + 1)} type="button">
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      )}
                    </section>
                  )}
                </div>
              )}

              {tab === 'swaps' && adminData && (
                <div className="admin-payments-layout">
                  <section className="admin-panel-card surface-card">
                    <div className="panel-card-header" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <h3>
                        <ArrowLeftRight size={16} /> Barter almashuvlar ({filteredSwaps.length})
                      </h3>
                      <div className="admin-filter-pills" style={{ marginBottom: 0 }}>
                        {[
                          { id: 'all', label: 'Barchasi' },
                          { id: 'pending', label: 'Kutilmoqda' },
                          { id: 'accepted', label: 'Qabul qilingan' },
                          { id: 'completed', label: 'Yakunlangan' },
                          { id: 'cancelled', label: 'Bekor' },
                        ].map((f) => (
                          <button
                            className={`admin-filter-pill ${swapFilter === f.id ? 'active' : ''}`}
                            key={f.id}
                            onClick={() => {
                              setSwapFilter(f.id as typeof swapFilter)
                              setSwapsPage(1)
                            }}
                            type="button"
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {filteredSwaps.length === 0 ? (
                      <div className="panel-empty">Almashuvlar topilmadi.</div>
                    ) : (
                      <>
                        <div className="admin-table-wrap">
                          <table className="admin-data-table">
                            <thead>
                              <tr>
                                <th>Yuboruvchi</th>
                                <th>Qabul qiluvchi</th>
                                <th>Almashuv</th>
                                <th>Format</th>
                                <th>Holat</th>
                                <th>Boshqaruv</th>
                                <th>Sana</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredSwaps
                                .slice((swapsPage - 1) * PAGE_SIZE, swapsPage * PAGE_SIZE)
                                .map((sw) => (
                                  <tr key={sw.id}>
                                    <td>@{sw.senderUsername}</td>
                                    <td>@{sw.receiverUsername}</td>
                                    <td>{sw.proposedSkill} / {sw.offerCanTeach}</td>
                                    <td>{sw.format || 'online'}</td>
                                    <td>
                                      <span
                                        className={`tx-status ${
                                          sw.status === 'completed'
                                            ? 'completed'
                                            : sw.status === 'declined' || sw.status === 'cancelled'
                                              ? 'rejected'
                                              : 'pending'
                                        }`}
                                      >
                                        {sw.status}
                                      </span>
                                    </td>
                                    <td>
                                      <select
                                        aria-label="Almashuv holati"
                                        className="form-control form-select admin-inline-select"
                                        disabled={actionBusy}
                                        onChange={(e) =>
                                          postAdminAction(
                                            {
                                              action: 'updateSwapStatus',
                                              swapId: sw.id,
                                              status: e.target.value,
                                            },
                                            'Almashuv holati yangilandi'
                                          )
                                        }
                                        value={sw.status}
                                      >
                                        <option value="pending">pending</option>
                                        <option value="accepted">accepted</option>
                                        <option value="completed">completed</option>
                                        <option value="declined">declined</option>
                                        <option value="cancelled">cancelled</option>
                                      </select>
                                    </td>
                                    <td className="tabular-nums">{new Date(sw.createdAt).toLocaleDateString('uz-UZ')}</td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                        {swapsTotalPages > 1 && (
                          <div className="admin-pagination">
                            <button disabled={swapsPage <= 1} onClick={() => setSwapsPage((p) => p - 1)} type="button">
                              <ChevronLeft size={14} />
                            </button>
                            <span className="tabular-nums">{swapsPage} / {swapsTotalPages}</span>
                            <button disabled={swapsPage >= swapsTotalPages} onClick={() => setSwapsPage((p) => p + 1)} type="button">
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </section>

                  <section className="admin-panel-card surface-card">
                    <div className="panel-card-header">
                      <h3>
                        <Star size={16} /> Sharhlar moderatsiyasi ({adminData.reviews?.length || 0})
                      </h3>
                    </div>
                    {!adminData.reviews?.length ? (
                      <div className="panel-empty">Hali sharhlar yo&apos;q.</div>
                    ) : (
                      <div className="admin-table-wrap">
                        <table className="admin-data-table">
                          <thead>
                            <tr>
                              <th>Muallif</th>
                              <th>Kimga</th>
                              <th>Baho</th>
                              <th>Izoh</th>
                              <th>Amal</th>
                            </tr>
                          </thead>
                          <tbody>
                            {adminData.reviews.slice(0, 40).map((rev) => (
                              <tr key={rev.id}>
                                <td>@{rev.reviewerUsername}</td>
                                <td>@{rev.targetUsername}</td>
                                <td className="tabular-nums">{rev.rating} / 5</td>
                                <td>{rev.comment}</td>
                                <td>
                                  <button
                                    className="admin-delete-offer-btn"
                                    disabled={actionBusy}
                                    onClick={() =>
                                      postAdminAction(
                                        { action: 'deleteReview', reviewId: rev.id },
                                        'Sharh o‘chirildi'
                                      )
                                    }
                                    title="Sharhni o'chirish"
                                    type="button"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>
              )}

              {tab === 'reports' && adminData && (
                <div className="admin-reports-manager">
                  <div className="admin-filter-pills">
                    {[
                      { key: 'all', label: 'Barchasi' },
                      { key: 'pending', label: 'Kutilmoqda' },
                      { key: 'reviewed', label: "Ko'rib chiqilmoqda" },
                      { key: 'resolved', label: 'Hal qilindi' },
                    ].map((item) => (
                      <button
                        className={`admin-filter-pill ${reportFilter === item.key ? 'active' : ''}`}
                        key={item.key}
                        onClick={() => setReportFilter(item.key as typeof reportFilter)}
                        type="button"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div className="admin-reports-list">
                    {filteredReports.length === 0 ? (
                      <div className="admin-empty-card surface-card">
                        Ushbu bo&apos;limda shikoyatlar topilmadi.
                      </div>
                    ) : (
                      filteredReports.map((rep) => (
                        <div className={`report-admin-card surface-card status-${rep.status}`} key={rep.id}>
                          <div className="report-card-top">
                            <div>
                              <strong className="report-title">{rep.reasonTitle}</strong>
                              <span className="report-target">
                                Obyekt: {rep.targetName} {rep.targetUsername && `(@${rep.targetUsername})`}
                              </span>
                            </div>
                            <span className={`report-status-badge ${rep.status}`}>{rep.status}</span>
                          </div>

                          <p className="report-desc-text">&ldquo;{rep.description}&rdquo;</p>
                          {rep.resolutionNote && (
                            <p className="report-resolution-note">
                              <strong>Moderator izohi:</strong> {rep.resolutionNote}
                            </p>
                          )}

                          <div className="report-note-row">
                            <input
                              className="form-control"
                              onChange={(e) =>
                                setReportNotes((prev) => ({ ...prev, [rep.id]: e.target.value }))
                              }
                              placeholder="Hal qilish izohi (ixtiyoriy)..."
                              value={reportNotes[rep.id] ?? rep.resolutionNote ?? ''}
                            />
                          </div>

                          <div className="report-card-footer">
                            <small>
                              Yuboruvchi: {rep.reporterName} (@{rep.reporterUsername})
                            </small>
                            <div className="report-actions">
                              {rep.status === 'pending' && (
                                <button
                                  className="admin-action-pill"
                                  onClick={() =>
                                    postAdminAction(
                                      {
                                        action: 'updateReport',
                                        reportId: rep.id,
                                        status: 'reviewed',
                                        resolutionNote: reportNotes[rep.id] || '',
                                      },
                                      "Shikoyat ko'rib chiqilmoqda"
                                    )
                                  }
                                  type="button"
                                >
                                  Ko&apos;rib chiqilmoqda
                                </button>
                              )}
                              {rep.status !== 'resolved' ? (
                                <button
                                  className="button button-primary resolve-btn"
                                  onClick={() =>
                                    postAdminAction(
                                      {
                                        action: 'updateReport',
                                        reportId: rep.id,
                                        status: 'resolved',
                                        resolutionNote: reportNotes[rep.id] || '',
                                      },
                                      'Shikoyat hal qilindi'
                                    )
                                  }
                                  type="button"
                                >
                                  <Check size={13} /> Hal qilindi
                                </button>
                              ) : (
                                <button
                                  className="admin-action-pill"
                                  onClick={() =>
                                    postAdminAction(
                                      { action: 'updateReport', reportId: rep.id, status: 'pending' },
                                      'Shikoyat qayta ochildi'
                                    )
                                  }
                                  type="button"
                                >
                                  Qayta ochish
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {tab === 'chat' && adminData && (
                <section className="admin-panel-card surface-card">
                  <div className="panel-card-header">
                    <h3>
                      <MessageSquare size={16} /> Community chat moderatsiyasi
                    </h3>
                  </div>
                  {!adminData.communityMessages?.length ? (
                    <div className="panel-empty">Community chatda xabarlar yo&apos;q.</div>
                  ) : (
                    <div className="admin-table-wrap">
                      <table className="admin-data-table">
                        <thead>
                          <tr>
                            <th>Muallif</th>
                            <th>Xabar</th>
                            <th>Vaqt</th>
                            <th>Amal</th>
                          </tr>
                        </thead>
                        <tbody>
                          {adminData.communityMessages.map((msg) => (
                            <tr key={msg.id}>
                              <td>{msg.senderName} (@{msg.senderUsername})</td>
                              <td>{msg.text}</td>
                              <td className="tabular-nums">{new Date(msg.createdAt).toLocaleString('uz-UZ')}</td>
                              <td>
                                <button
                                  className="admin-delete-offer-btn"
                                  disabled={actionBusy}
                                  onClick={() =>
                                    postAdminAction(
                                      { action: 'deleteChatMessage', messageId: msg.id },
                                      'Xabar o‘chirildi'
                                    )
                                  }
                                  title="Xabarni o'chirish"
                                  type="button"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {tab === 'smtp' && adminData && isMainAdmin && (
                <div className="admin-payments-layout">
                  <section className="admin-panel-card surface-card">
                    <div className="panel-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                      <h3>
                        <Mail size={16} /> SMTP Pochta Serverini Sozlash
                      </h3>
                      <span className={`tx-status ${adminData.smtp?.enabled || adminData.smtp?.resendConfigured ? 'completed' : 'pending'}`}>
                        {adminData.smtp?.resendConfigured
                          ? 'Resend API Faol'
                          : adminData.smtp?.enabled
                            ? 'SMTP Faol'
                            : 'Sozlanmagan (Dev)'}
                      </span>
                    </div>

                    <div className="admin-filter-pills" style={{ marginBottom: 14 }}>
                      <button
                        className="admin-filter-pill"
                        onClick={() => {
                          setSmtpHost('smtp.gmail.com')
                          setSmtpPort('465')
                          setSmtpSecure(true)
                        }}
                        type="button"
                      >
                        Gmail (465 SSL)
                      </button>
                      <button
                        className="admin-filter-pill"
                        onClick={() => {
                          setSmtpHost('smtp.gmail.com')
                          setSmtpPort('587')
                          setSmtpSecure(false)
                        }}
                        type="button"
                      >
                        Gmail (587 STARTTLS)
                      </button>
                      <button
                        className="admin-filter-pill"
                        onClick={() => {
                          setSmtpHost('smtp-relay.brevo.com')
                          setSmtpPort('587')
                          setSmtpSecure(false)
                        }}
                        type="button"
                      >
                        Brevo (587 STARTTLS)
                      </button>
                    </div>

                    <form
                      className="create-user-grid"
                      onSubmit={async (e) => {
                        e.preventDefault()
                        const ok = await postAdminAction(
                          {
                            action: 'saveSmtp',
                            host: smtpHost,
                            port: parseInt(smtpPort, 10) || 465,
                            secure: smtpSecure,
                            user: smtpUser,
                            pass: smtpPass,
                            from: smtpFrom || smtpUser,
                            enabled: smtpEnabled,
                          },
                          'SMTP sozlamalari saqlandi'
                        )
                        if (ok) setSmtpPass('')
                      }}
                    >
                      <div className="admin-field">
                        <label>SMTP Host</label>
                        <input
                          className="form-control"
                          onChange={(e) => setSmtpHost(e.target.value)}
                          placeholder="smtp.gmail.com"
                          required
                          value={smtpHost}
                        />
                      </div>
                      <div className="admin-field">
                        <label>SMTP Port</label>
                        <input
                          className="form-control"
                          onChange={(e) => {
                            setSmtpPort(e.target.value)
                            if (e.target.value === '465') setSmtpSecure(true)
                            if (e.target.value === '587') setSmtpSecure(false)
                          }}
                          required
                          type="number"
                          value={smtpPort}
                        />
                      </div>
                      <div className="admin-field">
                        <label>Ulanish turi</label>
                        <select
                          className="form-control form-select"
                          onChange={(e) => setSmtpSecure(e.target.value === 'ssl')}
                          value={smtpSecure ? 'ssl' : 'starttls'}
                        >
                          <option value="ssl">SSL / TLS (465)</option>
                          <option value="starttls">STARTTLS (587)</option>
                        </select>
                      </div>
                      <div className="admin-field">
                        <label>SMTP Email (User)</label>
                        <input
                          className="form-control"
                          onChange={(e) => setSmtpUser(e.target.value)}
                          required
                          type="email"
                          value={smtpUser}
                        />
                      </div>
                      <div className="admin-field">
                        <label>
                          App Password {adminData.smtp?.hasPassword ? '(saqlangan)' : ''}
                        </label>
                        <input
                          className="form-control"
                          onChange={(e) => setSmtpPass(e.target.value)}
                          placeholder={adminData.smtp?.hasPassword ? 'Yangilash uchun kiriting' : '16 xonali parol'}
                          type="password"
                          value={smtpPass}
                        />
                      </div>
                      <div className="admin-field">
                        <label>Yuboruvchi (From)</label>
                        <input
                          className="form-control"
                          onChange={(e) => setSmtpFrom(e.target.value)}
                          placeholder="Swaply <no-reply@swaply.uz>"
                          value={smtpFrom}
                        />
                      </div>
                      <div className="admin-field">
                        <label>Holati</label>
                        <select
                          className="form-control form-select"
                          onChange={(e) => setSmtpEnabled(e.target.value === 'on')}
                          value={smtpEnabled ? 'on' : 'off'}
                        >
                          <option value="on">Yoqilgan</option>
                          <option value="off">O‘chirilgan</option>
                        </select>
                      </div>
                      <div className="admin-field" style={{ justifyContent: 'flex-end' }}>
                        <button className="button button-primary" disabled={actionBusy} type="submit">
                          {actionBusy ? <Loader2 className="spin-icon" size={14} /> : 'Saqlash'}
                        </button>
                      </div>
                    </form>
                  </section>

                  <section className="admin-panel-card surface-card">
                    <div className="panel-card-header">
                      <h3>
                        <Send size={16} /> Test Xabar Yuborish
                      </h3>
                    </div>
                    <form
                      className="wallet-promo-row"
                      onSubmit={async (e) => {
                        e.preventDefault()
                        await postAdminAction(
                          {
                            action: 'testSmtp',
                            testEmail: testEmailTo.trim() || currentAdmin?.email || smtpUser,
                          },
                          `Test xabar yuborildi`
                        )
                      }}
                    >
                      <input
                        className="form-control"
                        onChange={(e) => setTestEmailTo(e.target.value)}
                        placeholder={currentAdmin?.email || 'Qabul qiluvchi email'}
                        type="email"
                        value={testEmailTo}
                      />
                      <button className="button button-primary" disabled={actionBusy} type="submit">
                        Yuborish
                      </button>
                    </form>
                  </section>
                </div>
              )}

              {tab === 'oauth' && adminData && isMainAdmin && (
                <div className="admin-payments-layout">
                  <section className="admin-panel-card surface-card">
                    <div
                      className="panel-card-header"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}
                    >
                      <h3>
                        <KeyRound size={16} /> Google va Telegram orqali kirish (OAuth)
                      </h3>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <span className={`tx-status ${adminData.oauth?.effectiveGoogleActive ? 'completed' : 'pending'}`}>
                          Google: {adminData.oauth?.effectiveGoogleActive ? 'Faol' : 'O‘chiq'}
                        </span>
                        <span className={`tx-status ${adminData.oauth?.effectiveTelegramActive ? 'completed' : 'pending'}`}>
                          Telegram: {adminData.oauth?.effectiveTelegramActive ? 'Faol' : 'O‘chiq'}
                        </span>
                      </div>
                    </div>

                    <p style={{ fontSize: 12, color: 'rgb(232 220 196 / 72%)', margin: '0 0 14px', lineHeight: 1.55 }}>
                      Google Cloud Console da Redirect URI sifatida:{' '}
                      <code>{MAIN_SITE_URL}/api/auth/google/callback</code> ni kiriting. Telegram uchun{' '}
                      <code>@BotFather</code> da <code>/setdomain</code> orqali domen manzilingizni bog‘lang.
                    </p>

                    <form
                      className="create-user-grid"
                      onSubmit={async (e) => {
                        e.preventDefault()
                        const ok = await postAdminAction(
                          {
                            action: 'saveOAuth',
                            googleEnabled,
                            googleClientId,
                            googleClientSecret,
                            telegramEnabled,
                            telegramBotUsername,
                            telegramBotToken,
                          },
                          'Google va Telegram kirish sozlamalari saqlandi'
                        )
                        if (ok) {
                          setGoogleClientSecret('')
                          setTelegramBotToken('')
                        }
                      }}
                    >
                      <div className="admin-field">
                        <label>Google kirish holati</label>
                        <select
                          className="form-control form-select"
                          onChange={(e) => setGoogleEnabled(e.target.value === 'on')}
                          value={googleEnabled ? 'on' : 'off'}
                        >
                          <option value="on">Yoqilgan</option>
                          <option value="off">O‘chirilgan</option>
                        </select>
                      </div>

                      <div className="admin-field">
                        <label>Google Client ID</label>
                        <input
                          className="form-control"
                          onChange={(e) => setGoogleClientId(e.target.value)}
                          placeholder="123456789-xxx.apps.googleusercontent.com"
                          value={googleClientId}
                        />
                      </div>

                      <div className="admin-field">
                        <label>
                          Google Client Secret {adminData.oauth?.hasGoogleSecret ? '(saqlangan)' : ''}
                        </label>
                        <input
                          className="form-control"
                          onChange={(e) => setGoogleClientSecret(e.target.value)}
                          placeholder={adminData.oauth?.hasGoogleSecret ? 'Yangilash uchun kiriting' : 'GOCSPX-...'}
                          type="password"
                          value={googleClientSecret}
                        />
                      </div>

                      <div className="admin-field">
                        <label>Telegram kirish holati</label>
                        <select
                          className="form-control form-select"
                          onChange={(e) => setTelegramEnabled(e.target.value === 'on')}
                          value={telegramEnabled ? 'on' : 'off'}
                        >
                          <option value="on">Yoqilgan</option>
                          <option value="off">O‘chirilgan</option>
                        </select>
                      </div>

                      <div className="admin-field">
                        <label>Telegram Bot Username (@ siz)</label>
                        <input
                          className="form-control"
                          onChange={(e) => setTelegramBotUsername(e.target.value.replace(/^@/, ''))}
                          placeholder="SwaplyAuthBot"
                          value={telegramBotUsername}
                        />
                      </div>

                      <div className="admin-field">
                        <label>
                          Telegram Bot Token {adminData.oauth?.hasTelegramToken ? '(saqlangan)' : ''}
                        </label>
                        <input
                          className="form-control"
                          onChange={(e) => setTelegramBotToken(e.target.value)}
                          placeholder={adminData.oauth?.hasTelegramToken ? 'Yangilash uchun kiriting' : '123456789:ABCdef...'}
                          type="password"
                          value={telegramBotToken}
                        />
                      </div>

                      <div className="admin-field" style={{ justifyContent: 'flex-end' }}>
                        <button className="button button-primary" disabled={actionBusy} type="submit">
                          {actionBusy ? <Loader2 className="spin-icon" size={14} /> : 'OAuth sozlamalarini saqlash'}
                        </button>
                      </div>
                    </form>
                  </section>
                </div>
              )}

              {tab === 'logs' && adminData && (
                <section className="admin-panel-card surface-card">
                  <div className="panel-card-header" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <h3>
                      <History size={16} /> Boshqaruv Audit Loglari ({filteredLogs.length})
                    </h3>
                    <div className="admin-toolbar-right">
                      <div className="admin-user-search-bar" style={{ minWidth: 220 }}>
                        <Search size={14} />
                        <input
                          className="form-control"
                          onChange={(e) => {
                            setLogSearch(e.target.value)
                            setLogsPage(1)
                          }}
                          placeholder="Loglarni qidirish..."
                          value={logSearch}
                        />
                      </div>
                      <button
                        className="admin-action-pill"
                        onClick={() => {
                          const header = ['Action', 'Actor', 'Role', 'Target', 'Details', 'Time']
                          const rows = filteredLogs.map((l) => [
                            l.action,
                            l.actorUsername,
                            l.actorRole,
                            l.target,
                            l.details || '',
                            l.createdAt,
                          ])
                          const csv = [header, ...rows]
                            .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
                            .join('\n')
                          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = `swaply-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`
                          a.click()
                          URL.revokeObjectURL(url)
                          showToast('Audit loglar CSV faylga yuklandi')
                        }}
                        type="button"
                      >
                        <Download size={14} />
                        <span>CSV</span>
                      </button>
                    </div>
                  </div>

                  {filteredLogs.length === 0 ? (
                    <div className="panel-empty">Audit loglar topilmadi.</div>
                  ) : (
                    <>
                      <div className="admin-table-wrap">
                        <table className="admin-data-table">
                          <thead>
                            <tr>
                              <th>Amal</th>
                              <th>Mas&apos;ul</th>
                              <th>Rol</th>
                              <th>Obyekt</th>
                              <th>Tafsilot</th>
                              <th>Vaqt</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredLogs
                              .slice((logsPage - 1) * PAGE_SIZE, logsPage * PAGE_SIZE)
                              .map((log) => (
                                <tr key={log.id}>
                                  <td><strong>{log.action}</strong></td>
                                  <td>@{log.actorUsername}</td>
                                  <td>{log.actorRole}</td>
                                  <td>{log.target}</td>
                                  <td>{log.details || '-'}</td>
                                  <td className="tabular-nums">{new Date(log.createdAt).toLocaleString('uz-UZ')}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                      {logsTotalPages > 1 && (
                        <div className="admin-pagination">
                          <button disabled={logsPage <= 1} onClick={() => setLogsPage((p) => p - 1)} type="button">
                            <ChevronLeft size={14} />
                          </button>
                          <span className="tabular-nums">{logsPage} / {logsTotalPages}</span>
                          <button disabled={logsPage >= logsTotalPages} onClick={() => setLogsPage((p) => p + 1)} type="button">
                            <ChevronRight size={14} />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}

              {tab === 'system' && adminData && isMainAdmin && (
                <div className="admin-payments-layout">
                  <section className="admin-panel-card surface-card">
                    <div className="panel-card-header" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <h3>
                        <HardDrive size={16} /> SQLite Ma&apos;lumotlar Bazasi va Kesh Monitori
                      </h3>
                      <button
                        className="admin-action-pill"
                        disabled={actionBusy}
                        onClick={() =>
                          postAdminAction({ action: 'clearCache' }, 'Server keshi muvaffaqiyatli tozalandi')
                        }
                        type="button"
                      >
                        <RefreshCw size={14} />
                        <span>Keshni tozalash</span>
                      </button>
                    </div>

                    {adminData.diagnostics && (
                      <div className="admin-system-grid">
                        <div className="admin-sys-box">
                          <span>SQLite Baza</span>
                          <strong className="tabular-nums">
                            {Math.max(1, Math.round(adminData.diagnostics.storage.sizeBytes / 1024))} KB
                          </strong>
                          <small>{adminData.diagnostics.storage.file}</small>
                        </div>
                        <div className="admin-sys-box">
                          <span>Kesh samaradorligi</span>
                          <strong className="tabular-nums">{adminData.diagnostics.cache.hitRate}%</strong>
                          <small>
                            {adminData.diagnostics.cache.entries} ta yozuv · {adminData.diagnostics.cache.hits} hit /{' '}
                            {adminData.diagnostics.cache.misses} miss
                          </small>
                        </div>
                        <div className="admin-sys-box">
                          <span>Server Uptime</span>
                          <strong className="tabular-nums">{adminData.diagnostics.uptimeSec}s</strong>
                          <small>{adminData.diagnostics.nodeVersion}</small>
                        </div>
                        <div className="admin-sys-box">
                          <span>Xotira (RSS)</span>
                          <strong className="tabular-nums">{adminData.diagnostics.memoryMb} MB</strong>
                          <small>SQL jadvallar faol</small>
                        </div>
                      </div>
                    )}
                  </section>

                  <section className="admin-panel-card surface-card">
                    <div className="panel-card-header">
                      <h3>
                        <Settings size={16} /> Platforma Sozlamalari va E&apos;lonlar
                      </h3>
                    </div>
                    <form
                      className="create-user-grid"
                      onSubmit={async (e) => {
                        e.preventDefault()
                        await postAdminAction(
                          {
                            action: 'savePlatformSettings',
                            announcementEnabled,
                            announcementText,
                            signupBonusCoins: Math.max(0, parseInt(signupBonusCoins, 10) || 0),
                            dailyClaimCoins: Math.max(1, parseInt(dailyClaimCoins, 10) || 1),
                            allowRegistrations,
                            maintenanceMode,
                          },
                          'Platforma sozlamalari saqlandi'
                        )
                      }}
                    >
                      <div className="admin-field" style={{ gridColumn: '1 / -1' }}>
                        <label>Sayt yuqori e&apos;loni (Banner matni)</label>
                        <input
                          className="form-control"
                          onChange={(e) => setAnnouncementText(e.target.value)}
                          placeholder="Masalan: Yangi hafta uchun +20% SWAPLY20 promo-kodi faol!"
                          value={announcementText}
                        />
                      </div>
                      <div className="admin-field">
                        <label>Banner holati</label>
                        <select
                          className="form-control form-select"
                          onChange={(e) => setAnnouncementEnabled(e.target.value === 'on')}
                          value={announcementEnabled ? 'on' : 'off'}
                        >
                          <option value="off">Yashirilgan</option>
                          <option value="on">Barchaga ko&apos;rsatilsin</option>
                        </select>
                      </div>
                      <div className="admin-field">
                        <label>Ro&apos;yxatdan o&apos;tish</label>
                        <select
                          className="form-control form-select"
                          onChange={(e) => setAllowRegistrations(e.target.value === 'on')}
                          value={allowRegistrations ? 'on' : 'off'}
                        >
                          <option value="on">Ochiq</option>
                          <option value="off">Vaqtincha yopiq</option>
                        </select>
                      </div>
                      <div className="admin-field">
                        <label>Yangi a&apos;zo bonusi (tanga)</label>
                        <input
                          className="form-control"
                          max={100}
                          min={0}
                          onChange={(e) => setSignupBonusCoins(e.target.value)}
                          type="number"
                          value={signupBonusCoins}
                        />
                      </div>
                      <div className="admin-field">
                        <label>Kunlik bepul bonus (tanga)</label>
                        <input
                          className="form-control"
                          max={20}
                          min={1}
                          onChange={(e) => setDailyClaimCoins(e.target.value)}
                          type="number"
                          value={dailyClaimCoins}
                        />
                      </div>
                      <div className="admin-field">
                        <label>Texnik rejim (Maintenance)</label>
                        <select
                          className="form-control form-select"
                          onChange={(e) => setMaintenanceMode(e.target.value === 'on')}
                          value={maintenanceMode ? 'on' : 'off'}
                        >
                          <option value="off">Normal ish tartibi</option>
                          <option value="on">Texnik ishlar rejimi</option>
                        </select>
                      </div>
                      <div className="admin-field" style={{ justifyContent: 'flex-end' }}>
                        <button className="button button-primary" disabled={actionBusy} type="submit">
                          {actionBusy ? <Loader2 className="spin-icon" size={14} /> : 'Sozlamalarni saqlash'}
                        </button>
                      </div>
                    </form>
                  </section>

                  <section className="admin-panel-card surface-card">
                    <div className="panel-card-header">
                      <h3>
                        <Megaphone size={16} /> Barcha a&apos;zolarga ommaviy bildirishnoma (Live Broadcast)
                      </h3>
                    </div>
                    <form
                      className="create-user-grid"
                      onSubmit={async (e) => {
                        e.preventDefault()
                        const ok = await postAdminAction(
                          {
                            action: 'broadcastNotification',
                            title: broadcastTitle,
                            body: broadcastBody,
                          },
                          'Bildirishnoma barcha foydalanuvchilarga yuborildi'
                        )
                        if (ok) {
                          setBroadcastTitle('')
                          setBroadcastBody('')
                        }
                      }}
                    >
                      <div className="admin-field">
                        <label>Sarlavha</label>
                        <input
                          className="form-control"
                          onChange={(e) => setBroadcastTitle(e.target.value)}
                          placeholder="Muhim yangilik"
                          required
                          value={broadcastTitle}
                        />
                      </div>
                      <div className="admin-field" style={{ gridColumn: '1 / -1' }}>
                        <label>Xabar matni</label>
                        <input
                          className="form-control"
                          onChange={(e) => setBroadcastBody(e.target.value)}
                          placeholder="Barcha foydalanuvchilarga jonli yetkaziladigan xabar..."
                          required
                          value={broadcastBody}
                        />
                      </div>
                      <div className="admin-field">
                        <button className="button button-primary" disabled={actionBusy} type="submit">
                          <Bell size={14} /> Barchaga yuborish
                        </button>
                      </div>
                    </form>
                  </section>
                </div>
              )}
            </main>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="admin-page-root">
      {toastPresence.mounted && (
        <aside aria-label="Xabarnoma" className={`toast-message surface-card ${toastPresence.closing ? 'is-closing' : ''}`}>
          <span className="toast-check">
            <Check aria-hidden="true" size={13} />
          </span>
          <span>{shownToast}</span>
        </aside>
      )}
      {isLoggedIn ? renderDashboard() : renderAuth()}
      {pendingDeleteOfferId && (
        <ConfirmActionModal
          busy={actionBusy}
          confirmLabel="Ha, o‘chirilsin"
          description="Haqiqatan ham bu taklifni o‘chirmoqchimisiz? Bu amalni ortga qaytarib bo‘lmaydi."
          onClose={() => {
            if (!actionBusy) setPendingDeleteOfferId(null)
          }}
          onConfirm={confirmDeleteOffer}
          title="Taklifni o‘chirish"
        />
      )}
    </div>
  )
}
