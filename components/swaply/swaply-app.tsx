'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  LogIn,
  Mail,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
  UserPlus,
} from 'lucide-react'
import { Hero } from './hero'
import { SkillCard } from './skill-card'
import { Topbar } from './topbar'
import { useSocket } from './socket-context'
import type { AuthUser } from './swaply-modals'
import { copy } from './translations'
import {
  type Locale,
  type Offer,
  type MemberUser,
  type Gender,
  type AppNotification,
  type PlatformStats,
  type PaginationMeta,
} from './types'
import { CATEGORIES as CATEGORIES_LIB } from '@/lib/categories'
import { usePresence } from './use-presence'

// Lazy-loaded modals to minimize initial bundle size
const AuthModal = dynamic(() => import('./swaply-modals').then((m) => m.AuthModal), { ssr: false })
const OfferModal = dynamic(() => import('./swaply-modals').then((m) => m.OfferModal), { ssr: false })
const ProfileModal = dynamic(() => import('./swaply-modals').then((m) => m.ProfileModal), { ssr: false })
const PublicProfileModal = dynamic(() => import('./swaply-modals').then((m) => m.PublicProfileModal), { ssr: false })
const WalletModal = dynamic(() => import('./swaply-modals').then((m) => m.WalletModal), { ssr: false })
const ConfirmUnlockModal = dynamic(() => import('./swaply-modals').then((m) => m.ConfirmUnlockModal), { ssr: false })
const SecurityNoticeModal = dynamic(() => import('./swaply-modals').then((m) => m.SecurityNoticeModal), { ssr: false })
const ReportModal = dynamic(() => import('./swaply-modals').then((m) => m.ReportModal), { ssr: false })
const ConfirmActionModal = dynamic(() => import('./swaply-modals').then((m) => m.ConfirmActionModal), { ssr: false })
const SwapProposalModal = dynamic(() => import('./swaply-modals').then((m) => m.SwapProposalModal), { ssr: false })
const MySwapsModal = dynamic(() => import('./swaply-modals').then((m) => m.MySwapsModal), { ssr: false })

const CLIENT_OFFERS_PAGE_SIZE = 9

export function SwaplyApp({
  initialOffers: ssrOffers,
  initialMembers: ssrMembers,
  initialStats: ssrStats,
  initialPagination: ssrPagination,
  announcement,
}: {
  initialOffers?: Offer[]
  initialMembers?: MemberUser[]
  initialStats?: PlatformStats
  initialPagination?: PaginationMeta
  announcement?: string
} = {}) {
  const router = useRouter()
  const { totalUnread, onlineCount, subscribeNotifications } = useSocket()
  const [locale, setLocale] = useState<Locale>('UZ')
  const [offers, setOffers] = useState<Offer[]>(ssrOffers || [])
  const [members, setMembers] = useState<MemberUser[]>(ssrMembers || [])
  const [platformStats, setPlatformStats] = useState<PlatformStats>(
    ssrStats || {
      totalMembers: ssrMembers?.length || 0,
      activeOffers: ssrOffers?.length || 0,
      completedSwaps: 0,
    }
  )
  const [offersPagination, setOffersPagination] = useState<PaginationMeta>(
    ssrPagination || {
      page: 1,
      limit: CLIENT_OFFERS_PAGE_SIZE,
      total: ssrOffers?.length || 0,
      totalPages: 1,
      hasNext: false,
      hasPrev: false,
    }
  )
  const [offersPage, setOffersPage] = useState(1)
  const [coins, setCoins] = useState(0)
  const [claimed, setClaimed] = useState(false)
  const [revealedContacts, setRevealedContacts] = useState<string[]>([])
  const [favorites, setFavorites] = useState<string[]>([])
  const [activeCategory, setActiveCategory] = useState(copy.UZ.all)
  const [filterOnlyMine, setFilterOnlyMine] = useState(false)
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all')
  const [locationFilter, setLocationFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'rating' | 'verified'>('newest')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [showScrollTop, setShowScrollTop] = useState(false)
  const [viewMode, setViewMode] = useState<'offers' | 'favorites'>('offers')
  const [search, setSearch] = useState('')
  const hasHydratedRef = useRef(false)
  const [modal, setModal] = useState<
    | 'auth'
    | 'offer'
    | 'profile'
    | 'wallet'
    | 'publicProfile'
    | 'confirmUnlock'
    | 'securityNotice'
    | 'report'
    | 'confirmDelete'
    | 'swapProposal'
    | 'mySwaps'
    | null
  >(null)

  const [editingOffer, setEditingOffer] = useState<Offer | null>(null)
  const [pendingDeleteOfferId, setPendingDeleteOfferId] = useState<string | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [selectedOfferForSwap, setSelectedOfferForSwap] = useState<Offer | null>(null)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0)
  const [pendingSwapsCount, setPendingSwapsCount] = useState(0)

  const [selectedMember, setSelectedMember] = useState<MemberUser | null>(null)
  const [selectedOfferForUnlock, setSelectedOfferForUnlock] = useState<Offer | null>(null)
  const [unlockedConversationId, setUnlockedConversationId] = useState<string | null>(null)
  const [reportTargetOffer, setReportTargetOffer] = useState<Offer | null>(null)
  const [reportTargetMember, setReportTargetMember] = useState<MemberUser | null>(null)

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authReason, setAuthReason] = useState<string>('')
  const [toastMessage, setToastMessage] = useState('')
  const toastPresence = usePresence(Boolean(toastMessage), 220)
  const [shownToast, setShownToast] = useState('')
  if (toastMessage && toastMessage !== shownToast) setShownToast(toastMessage)
  const toastTimerRef = useRef<number | null>(null)

  const [profile, setProfile] = useState<{
    name: string
    username?: string
    bio: string
    avatar: string
    gender?: Gender
  }>({
    name: '',
    username: '',
    bio: '',
    avatar: '',
    gender: 'male',
  })
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [isLoggedIn, setIsLoggedIn] = useState(false)

  const text = copy[locale]
  const categories = [text.all, ...text.categories]

  function handleLocaleChange(nextLocale: Locale) {
    const currentIndex = categories.indexOf(activeCategory)
    const nextText = copy[nextLocale]
    const nextCategories = [nextText.all, ...nextText.categories]
    setLocale(nextLocale)
    setActiveCategory(nextCategories[currentIndex >= 0 ? currentIndex : 0])
    if (typeof window !== 'undefined') {
      localStorage.setItem('swaply_locale', nextLocale)
    }
  }

  function resolveCanonicalCategory(catLabel: string): string {
    const selectedCategoryIndex = CATEGORIES_LIB.findIndex(
      (c) =>
        c.id === catLabel ||
        c.name === catLabel ||
        c.uz === catLabel ||
        c.ru === catLabel ||
        c.en === catLabel
    )
    if (selectedCategoryIndex > 0) {
      return CATEGORIES_LIB[selectedCategoryIndex - 1]?.uz || catLabel
    }
    const allLabels = new Set([copy.UZ.all, copy.RU.all, copy.EN.all, 'all'])
    if (allLabels.has(catLabel)) return 'all'
    return catLabel
  }

  async function fetchData(showFeedback = false, targetPage = offersPage, signal?: AbortSignal) {
    if (showFeedback) setIsRefreshing(true)
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('swaply_token') : null
      const params = new URLSearchParams()
      params.set('page', String(targetPage))
      params.set('limit', String(CLIENT_OFFERS_PAGE_SIZE))
      params.set('sort', sortBy)

      const canonCategory = resolveCanonicalCategory(activeCategory)
      if (canonCategory !== 'all' && viewMode !== 'favorites') params.set('category', canonCategory)
      if (genderFilter !== 'all') params.set('gender', genderFilter)
      if (locationFilter !== 'all') params.set('location', locationFilter)
      if (search.trim()) params.set('search', search.trim())
      if (filterOnlyMine && token) params.set('onlyMine', '1')
      if (viewMode === 'favorites' && token) params.set('favorites', '1')

      const [offersRes, usersRes] = await Promise.all([
        fetch(`/api/offers?${params.toString()}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal,
        }),
        fetch('/api/users', { signal }),
      ])

      if (offersRes.ok) {
        const offersData = await offersRes.json()
        if (Array.isArray(offersData.offers)) {
          setOffers(offersData.offers)
        }
        if (offersData.pagination) {
          setOffersPagination(offersData.pagination)
        }
        if (offersData.stats) {
          setPlatformStats(offersData.stats)
        }
      }

      if (usersRes.ok) {
        const usersData = await usersRes.json()
        if (Array.isArray(usersData.users)) {
          setMembers(usersData.users)
        }
      }
      if (showFeedback) showToast('Ma’lumotlar yangilandi')
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        console.warn('Data fetch error, using local fallback:', err)
      }
    } finally {
      if (showFeedback) setIsRefreshing(false)
    }
  }

  useEffect(() => {
    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      fetchData(false, offersPage, controller.signal)
    }, search.trim() ? 220 : 20)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [offersPage, activeCategory, genderFilter, locationFilter, sortBy, search, filterOnlyMine, viewMode])

  async function fetchNotificationsAndSwaps() {
    const token = typeof window !== 'undefined' ? localStorage.getItem('swaply_token') : null
    if (!token) return
    try {
      const [notifRes, swapsRes] = await Promise.all([
        fetch('/api/notifications', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/swaps', { headers: { Authorization: `Bearer ${token}` } }),
      ])
      if (notifRes.ok) {
        const nData = await notifRes.json()
        if (Array.isArray(nData.notifications)) setNotifications(nData.notifications)
        if (typeof nData.unreadCount === 'number') setUnreadNotificationsCount(nData.unreadCount)
      }
      if (swapsRes.ok) {
        const sData = await swapsRes.json()
        if (Array.isArray(sData.incoming)) {
          setPendingSwapsCount(sData.incoming.filter((s: { status: string }) => s.status === 'pending').length)
        }
      }
    } catch {}
  }

  useEffect(() => {
    const unsubscribe = subscribeNotifications((notif) => {
      setNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id)].slice(0, 30))
      setUnreadNotificationsCount((c) => c + 1)
      showToast(notif.title)
      if (notif.type === 'swap_request' || notif.type === 'swap_update') {
        fetchNotificationsAndSwaps()
      }
    })
    return unsubscribe
  }, [subscribeNotifications])

  async function handleMarkNotificationsRead() {
    const token = localStorage.getItem('swaply_token')
    if (!token) return
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        setUnreadNotificationsCount(0)
      }
    } catch {}
  }

  useEffect(() => {
    if (!ssrOffers || ssrOffers.length === 0 || !ssrMembers) {
      fetchData()
    }

    try {
      const savedFavs = localStorage.getItem('swaply_favorites')
      if (savedFavs) {
        setFavorites(JSON.parse(savedFavs))
      }
    } catch {}

    // URL deep-link (?offer=<id> or ?user=<username>)
    try {
      const params = new URLSearchParams(window.location.search)
      const offerIdParam = params.get('offer')
      const userParam = params.get('user')
      if (offerIdParam && ssrOffers) {
        const target = ssrOffers.find((o) => o.id === offerIdParam)
        if (target) {
          setSearch(target.canTeach)
          openPublicProfile(target)
        }
      } else if (userParam && ssrMembers) {
        const targetMember = ssrMembers.find((m) => m.username.toLowerCase() === userParam.toLowerCase())
        if (targetMember) openPublicProfile(targetMember)
      }
    } catch {}
  }, [])

  useEffect(() => {
    function handleScroll() {
      setShowScrollTop(window.scrollY > 420)
    }
    function handleEscape(e: KeyboardEvent) {
      // ModalFrame o'zi Escape'ni boshqaradi (yopilish animatsiyasi va onClose bilan)
      if (e.key === 'Escape' && modal && !document.querySelector('.modal-panel[aria-modal="true"]')) {
        setModal(null)
      }
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('keydown', handleEscape)
    return () => {
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('keydown', handleEscape)
    }
  }, [modal])

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]

    const applyAuthenticatedUser = (user: AuthUser, token?: string | null) => {
      if (token) {
        localStorage.setItem('swaply_token', token)
      }
      localStorage.setItem('swaply_user', JSON.stringify(user))
      setAuthUser(user)
      setIsLoggedIn(true)
      setCoins(user.coins ?? 0)
      if (Array.isArray(user.unlockedOfferIds)) {
        setRevealedContacts(user.unlockedOfferIds)
      }
      if (user.lastClaimDate === today) {
        setClaimed(true)
      }
      setProfile({
        name: user.name,
        username: user.username || '',
        bio: user.bio || '',
        avatar: user.avatar || '',
        gender: user.gender || 'male',
      })
    }

    const syncFavorites = (userFavs: string[], token: string) => {
      const localFavs: string[] = (() => {
        try {
          return JSON.parse(localStorage.getItem('swaply_favorites') || '[]')
        } catch {
          return []
        }
      })()
      if (localFavs.length > 0) {
        fetch('/api/favorites', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ offerIds: localFavs }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((syncData) => {
            if (Array.isArray(syncData?.favorites)) {
              setFavorites(syncData.favorites)
              localStorage.setItem('swaply_favorites', JSON.stringify(syncData.favorites))
            }
          })
          .catch(() => {})
      } else {
        setFavorites(userFavs)
      }
    }

    // Check OAuth URL status params (?authSuccess=... / ?authError=...) & #tgAuthResult=
    const urlParams = new URLSearchParams(window.location.search)
    const authSuccess = urlParams.get('authSuccess')
    const authError = urlParams.get('authError')
    if (authSuccess || authError) {
      urlParams.delete('authSuccess')
      urlParams.delete('authError')
      const cleanQs = urlParams.toString()
      const cleanUrl = `${window.location.pathname}${cleanQs ? `?${cleanQs}` : ''}${window.location.hash}`
      window.history.replaceState({}, '', cleanUrl)

      if (authError) {
        const errMessages: Record<string, string> = {
          google_not_configured: 'Google orqali kirish hali sozlanmagan',
          google_cancelled: 'Google orqali kirish bekor qilindi',
          google_invalid_state: 'Xavfsizlik tekshiruvi muddati tugadi, qayta urining',
          google_unverified_email: 'Google emailingiz tasdiqlanmagan',
          telegram_not_configured: 'Telegram orqali kirish hali sozlanmagan',
          telegram_invalid: 'Telegram tasdiqlash ma’lumotlari yaroqsiz',
          banned: 'Sizning hisobingiz bloklangan',
          registrations_closed: 'Yangi ro‘yxatdan o‘tish vaqtincha yopilgan',
        }
        showToast(errMessages[authError] || 'Tizimga kirishda xatolik yuz berdi')
      }
    }

    // Handle Telegram OAuth fragment redirect (#tgAuthResult=...)
    const hash = window.location.hash || ''
    if (hash.startsWith('#tgAuthResult=')) {
      const encoded = hash.slice('#tgAuthResult='.length)
      window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}`)
      try {
        const decoded = JSON.parse(atob(decodeURIComponent(encoded))) as Record<string, unknown>
        fetch('/api/auth/telegram', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(decoded),
        })
          .then((r) => r.json().then((d) => ({ ok: r.ok, data: d })))
          .then(({ ok, data }) => {
            if (ok && data?.user && data?.token) {
              applyAuthenticatedUser(data.user, data.token)
              window.dispatchEvent(new Event('swaply-auth-changed'))
              fetchData()
              fetchNotificationsAndSwaps()
              showToast(`Xush kelibsiz, ${data.user.name}!`)
            } else {
              showToast(data?.error || 'Telegram orqali kirishda xatolik')
            }
          })
          .catch(() => showToast('Telegram orqali kirishda xatolik'))
        return
      } catch {}
    }

    const savedUser = localStorage.getItem('swaply_user')
    const savedToken = localStorage.getItem('swaply_token')

    if (savedUser && savedToken) {
      try {
        const user = JSON.parse(savedUser) as AuthUser
        applyAuthenticatedUser(user)
      } catch {}
    }

    fetch('/api/auth/me', {
      headers: savedToken ? { Authorization: `Bearer ${savedToken}` } : {},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          const activeToken = data.token || savedToken || ''
          applyAuthenticatedUser(data.user, activeToken || null)
          if (Array.isArray(data.user.favoriteOfferIds) && activeToken) {
            syncFavorites(data.user.favoriteOfferIds, activeToken)
          }
          if (!savedToken && activeToken) {
            window.dispatchEvent(new Event('swaply-auth-changed'))
          }
          if (authSuccess === 'google') {
            showToast(`Google orqali xush kelibsiz, ${data.user.name}!`)
          } else if (authSuccess === 'telegram') {
            showToast(`Telegram orqali xush kelibsiz, ${data.user.name}!`)
          }
          fetchData()
          fetchNotificationsAndSwaps()
        } else if (savedUser || savedToken) {
          handleLogoutCleanup()
        } else {
          setCoins(0)
          setIsLoggedIn(false)
          setAuthUser(null)
        }
      })
      .catch(() => {})
  }, [])

  function handleLogoutCleanup() {
    fetch('/api/auth/logout', { method: 'POST' }).catch(() => {})
    localStorage.removeItem('swaply_token')
    localStorage.removeItem('swaply_user')
    setAuthUser(null)
    setIsLoggedIn(false)
    setCoins(0)
    setClaimed(false)
    setProfile({ name: '', username: '', bio: '', avatar: '', gender: 'male' })
    setRevealedContacts([])
    setNotifications([])
    setUnreadNotificationsCount(0)
    setPendingSwapsCount(0)
    setFilterOnlyMine(false)
    window.dispatchEvent(new Event('swaply-auth-changed'))
    fetchData()
  }

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        document.querySelector<HTMLInputElement>('.search-field input')?.focus()
      }
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  const myOffersCount = useMemo(() => {
    if (!authUser) return 0
    return offers.filter((o) => o.userId === authUser.id).length
  }, [offers, authUser])

  async function toggleBookmark(offerId: string) {
    if (!isLoggedIn) {
      setAuthMode('login')
      setAuthReason('Takliflarni sevimlilarga saqlash uchun profilingizga kiring!')
      setModal('auth')
      showToast('Sevimlilarga qo‘shish uchun tizimga kiring')
      return
    }

    const willAdd = !favorites.includes(offerId)
    setFavorites((prev) => {
      const next = prev.includes(offerId) ? prev.filter((id) => id !== offerId) : [...prev, offerId]
      localStorage.setItem('swaply_favorites', JSON.stringify(next))
      return next
    })
    showToast(willAdd ? 'Taklif sevimlilarga saqlandi' : 'Taklif sevimlilardan o‘chirildi')

    const token = localStorage.getItem('swaply_token')
    if (token) {
      try {
        const res = await fetch('/api/favorites', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ offerId }),
        })
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data.favorites)) {
            setFavorites(data.favorites)
            localStorage.setItem('swaply_favorites', JSON.stringify(data.favorites))
          }
        }
      } catch {}
    }
  }

  const availableLocations = useMemo(() => {
    const set = new Set<string>()
    for (const o of offers) {
      if (o.location) {
        const city = o.location.split(',')[0].trim()
        if (city) set.add(city)
      }
    }
    return Array.from(set).slice(0, 6)
  }, [offers])

  const displayedOffers = useMemo(() => {
    if (viewMode === 'favorites' && !isLoggedIn) {
      return offers.filter((o) => favorites.includes(o.id))
    }
    return offers
  }, [offers, viewMode, isLoggedIn, favorites])

  function changeOffersPage(nextPage: number) {
    const clamped = Math.max(1, Math.min(offersPagination.totalPages, nextPage))
    setOffersPage(clamped)
    const el = document.getElementById('offers')
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function showToast(message: string) {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current)
    }
    setToastMessage(message)
    toastTimerRef.current = window.setTimeout(() => setToastMessage(''), 3500)
  }

  function handleAddOfferClick() {
    if (!isLoggedIn) {
      setAuthMode('register')
      setAuthReason('Taklif qo‘shishingiz uchun avval ro‘yxatdan o‘ting yoki hisobingizga kiring!')
      setModal('auth')
      showToast('Taklif qo‘shish uchun avval tizimga kiring')
      return
    }
    setEditingOffer(null)
    setModal('offer')
  }

  function handleEditOfferClick(offer: Offer) {
    setEditingOffer(offer)
    setModal('offer')
  }

  async function handleTogglePauseOffer(offer: Offer) {
    const token = localStorage.getItem('swaply_token')
    if (!token) return
    try {
      const res = await fetch('/api/offers', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id: offer.id, paused: !offer.paused }),
      })
      const data = await res.json()
      if (res.ok && data.offer) {
        setOffers((prev) => prev.map((o) => (o.id === offer.id ? data.offer : o)))
        showToast(data.offer.paused ? 'Taklif vaqtincha to‘xtatildi' : 'Taklif qayta faollashtirildi')
      } else {
        showToast(data.error || 'Holatni o‘zgartirib bo‘lmadi')
      }
    } catch {
      showToast('Serverga ulanishda xatolik')
    }
  }

  async function handleClaimDailyCoin() {
    if (!isLoggedIn) {
      setAuthMode('register')
      setAuthReason('Kunlik bepul tangani olish uchun avval hisobingizga kiring!')
      setModal('auth')
      showToast('Tangalarni olish uchun avval ro‘yxatdan o‘ting yoki tizimga kiring')
      return
    }

    if (claimed) {
      showToast('Siz bugungi bonus tangani olgansiz. Ertaga yana kiring!')
      return
    }

    const token = localStorage.getItem('swaply_token')
    if (!token) return

    try {
      const res = await fetch('/api/coins/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()

      if (res.ok) {
        setCoins(data.coins)
        setClaimed(true)
        if (authUser) {
          const updatedUser = { ...authUser, coins: data.coins }
          setAuthUser(updatedUser)
          localStorage.setItem('swaply_user', JSON.stringify(updatedUser))
        }
        showToast(data.message || 'Kunlik bonus: +1 tanga hamyoningizga qo‘shildi!')
      } else {
        if (data.alreadyClaimed) {
          setClaimed(true)
        }
        showToast(data.error || 'Kunlik bonusni olishda xatolik')
      }
    } catch {
      showToast('Serverga ulanishda xatolik')
    }
  }

  function handleProfileClick() {
    if (!isLoggedIn) {
      setAuthMode('login')
      setAuthReason('Shaxsiy profilingizni boshqarish uchun avval tizimga kiring!')
      setModal('auth')
      showToast('Profil bo‘limi uchun avval tizimga kiring')
      return
    }
    setModal('profile')
  }

  function handleWalletClick() {
    if (!isLoggedIn) {
      setAuthMode('login')
      setAuthReason('Tanga balansi va hamyonni to‘ldirish uchun tizimga kiring!')
      setModal('auth')
      showToast('Hamyon bo‘limi uchun avval tizimga kiring')
      return
    }
    setModal('wallet')
  }

  function openPublicProfile(memberOrOffer: MemberUser | Offer) {
    if ('skillsTeach' in memberOrOffer) {
      setSelectedMember(memberOrOffer)
    } else {
      const found = members.find((m) => m.id === memberOrOffer.userId || m.username === memberOrOffer.username)
      if (found) {
        setSelectedMember(found)
      } else {
        setSelectedMember({
          id: memberOrOffer.userId || 0,
          name: memberOrOffer.name,
          username: memberOrOffer.username || memberOrOffer.name.toLowerCase().replace(/\s+/g, '_'),
          avatar: memberOrOffer.avatar,
          bio: memberOrOffer.description || '',
          gender: memberOrOffer.gender,
          location: memberOrOffer.location || 'Toshkent',
          rating: memberOrOffer.rating,
          verified: memberOrOffer.verified,
          offersCount: 1,
          skillsTeach: [memberOrOffer.canTeach],
          skillsLearn: [memberOrOffer.wantsToLearn],
          phone: memberOrOffer.phone,
          telegram: memberOrOffer.telegram,
          whatsapp: memberOrOffer.whatsapp,
          createdAt: memberOrOffer.createdAt || new Date().toISOString(),
        })
      }
    }
    setModal('publicProfile')
  }

  function handleOpenSwapProposal(offer: Offer) {
    if (!isLoggedIn) {
      setAuthMode('login')
      setAuthReason('Barter almashuv taklifi yuborish uchun avval tizimga kiring!')
      setModal('auth')
      showToast('Taklif yuborish uchun avval tizimga kiring')
      return
    }
    if (offer.userId === authUser?.id) {
      showToast('O‘zingizning e‘loningizga taklif yubora olmaysiz')
      return
    }
    setSelectedOfferForSwap(offer)
    setModal('swapProposal')
  }

  async function handleStartChat(targetUserId?: number, targetUsername?: string) {
    const token = localStorage.getItem('swaply_token')
    if (!token) {
      setAuthMode('login')
      setAuthReason('Shaxsiy chat ochish uchun avval tizimga kiring!')
      setModal('auth')
      return
    }
    try {
      const res = await fetch('/api/chat/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ targetUserId, targetUsername }),
      })
      const data = await res.json()
      if (!res.ok) {
        showToast(data.error || 'Chatni ochib bo‘lmadi')
        return
      }
      router.push(`/chat?conversationId=${encodeURIComponent(data.conversation.id)}`)
    } catch {
      showToast('Server bilan bog‘lanishda xatolik')
    }
  }

  function handleShareOffer(offer: Offer) {
    const shareUrl = `${window.location.origin}/?offer=${encodeURIComponent(offer.id)}`
    navigator.clipboard?.writeText(shareUrl)
    showToast('Taklif havolasi nusxalandi!')
  }

  // Kontakt ochish tugmasi bosilganda:
  function handleUnlockContactClick(offer: Offer) {
    if (!isLoggedIn) {
      setAuthMode('login')
      setAuthReason('Kontakt ma’lumotlarini ochish va bog‘lanish uchun avval tizimga kiring!')
      setModal('auth')
      showToast('Kontaktni ochish uchun avval tizimga kiring')
      return
    }

    if (offer.userId === authUser?.id) {
      setRevealedContacts((current) => [...current, offer.id])
      showToast('Bu sizning o‘zingizning e‘loningiz')
      return
    }

    if (revealedContacts.includes(offer.id)) {
      handleStartChat(offer.userId, offer.username)
      return
    }

    // Tasdiqlash dialogini ochish:
    setUnlockedConversationId(null)
    setSelectedOfferForUnlock(offer)
    setModal('confirmUnlock')
  }

  // Tasdiqlash modalida "Lichkani ochish (-1 tanga)" bosilganda:
  async function handleConfirmUnlock() {
    if (!selectedOfferForUnlock) return

    const token = localStorage.getItem('swaply_token')
    if (!token) {
      setModal('auth')
      return
    }

    try {
      const res = await fetch('/api/coins/spend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ offerId: selectedOfferForUnlock.id, amount: 1 }),
      })
      const data = await res.json()

      if (res.ok) {
        setCoins(data.coins)
        if (authUser) {
          const updatedUser = { ...authUser, coins: data.coins }
          setAuthUser(updatedUser)
          localStorage.setItem('swaply_user', JSON.stringify(updatedUser))
        }

        if (data.contact) {
          setOffers((prev) =>
            prev.map((item) =>
              item.id === selectedOfferForUnlock.id
                ? {
                    ...item,
                    ...(data.targetUserId ? { userId: data.targetUserId } : {}),
                    ...(data.targetUsername ? { username: data.targetUsername } : {}),
                    contact: data.contact.contact || item.contact,
                    phone: data.contact.phone,
                    telegram: data.contact.telegram,
                    whatsapp: data.contact.whatsapp,
                  }
                : item
            )
          )
        }

        if (typeof data.conversationId === 'string' && data.conversationId) {
          setUnlockedConversationId(data.conversationId)
        }

        setRevealedContacts((prev) =>
          prev.includes(selectedOfferForUnlock.id) ? prev : [...prev, selectedOfferForUnlock.id]
        )
        showToast(
          data.conversationId
            ? `${selectedOfferForUnlock.name} bilan 2 kishilik maxfiy Direct ochildi!`
            : `${selectedOfferForUnlock.name} kontakt ma’lumotlari ochildi!`
        )

        // Xavfsizlik eslatmasi + Directga tezkor o'tish modalini ochish:
        setModal('securityNotice')
      } else {
        showToast(data.error || 'Tangalar yetarli emas!')
      }
    } catch {
      showToast('Server bilan bog‘lanishda xatolik yuz berdi')
    }
  }

  // Shikoyat modalini ochish
  function handleOpenReport(offer?: Offer, member?: MemberUser) {
    if (!isLoggedIn) {
      setAuthMode('login')
      setAuthReason('Shikoyat qoldirish uchun avval tizimga kiring!')
      setModal('auth')
      showToast('Shikoyat qoldirish uchun tizimga kiring')
      return
    }

    setReportTargetOffer(offer || null)
    setReportTargetMember(member || null)
    setModal('report')
  }

  async function saveOffer(offerData: {
    id?: string
    canTeach: string
    wantsToLearn: string
    category: string
    description: string
    location?: string
    gender?: Gender
    phone?: string
    telegram?: string
    whatsapp?: string
  }) {
    const token = localStorage.getItem('swaply_token')
    if (!token) {
      showToast('Taklif qo‘shish uchun tizimga kirishingiz shart')
      setAuthMode('login')
      setModal('auth')
      return
    }

    const isEdit = Boolean(offerData.id)

    try {
      const res = await fetch('/api/offers', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(offerData),
      })

      const data = await res.json()

      if (res.ok && data.offer) {
        if (isEdit) {
          setOffers((current) => current.map((o) => (o.id === data.offer.id ? data.offer : o)))
          showToast('Taklif muvaffaqiyatli yangilandi')
        } else {
          setOffers((current) => [data.offer, ...current])
          showToast('Yangi taklifingiz muvaffaqiyatli e‘lon qilindi!')
        }
        setEditingOffer(null)
        setModal(null)
        fetchData()
      } else {
        showToast(data.error || 'Taklifni saqlashda xatolik yuz berdi')
      }
    } catch {
      showToast('Serverga ulanishda xatolik yuz berdi')
    }
  }

  function handleDeleteOffer(offerId: string) {
    setPendingDeleteOfferId(offerId)
    setModal('confirmDelete')
  }

  async function confirmDeleteOffer() {
    if (!pendingDeleteOfferId) return
    const token = localStorage.getItem('swaply_token')
    if (!token) return

    setDeleteBusy(true)
    try {
      const res = await fetch(`/api/offers?id=${pendingDeleteOfferId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.ok) {
        setOffers((current) => current.filter((o) => o.id !== pendingDeleteOfferId))
        setFavorites((current) => current.filter((id) => id !== pendingDeleteOfferId))
        showToast('Taklifingiz muvaffaqiyatli o‘chirildi')
        setModal(null)
        setPendingDeleteOfferId(null)
        fetchData()
      } else {
        const data = await res.json()
        showToast(data.error || 'E‘lonni o‘chirishda xatolik')
      }
    } catch {
      showToast('Serverga ulanishda xatolik')
    } finally {
      setDeleteBusy(false)
    }
  }

  async function saveProfile(updatedProfile: {
    name: string
    username?: string
    bio: string
    avatar: string
    gender?: Gender
    hideExternalContacts?: boolean
  }) {
    const token = localStorage.getItem('swaply_token')
    if (!token) return

    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(updatedProfile),
      })

      const data = await res.json()

      if (res.ok && data.user) {
        setProfile({
          name: data.user.name,
          username: data.user.username || '',
          bio: data.user.bio || '',
          avatar: data.user.avatar || '',
          gender: data.user.gender || 'male',
        })
        setAuthUser(data.user)
        localStorage.setItem('swaply_user', JSON.stringify(data.user))
        setModal(null)
        showToast('Profilingiz muvaffaqiyatli saqlandi!')
        fetchData()
      } else {
        showToast(data.error || 'Profilni yangilashda xatolik')
      }
    } catch {
      showToast('Serverga ulanishda xatolik')
    }
  }

  function handleTopUpSubmitted(message: string) {
    showToast(message)
  }

  function handleAuthDone(user: AuthUser, token: string) {
    setAuthUser(user)
    setIsLoggedIn(true)
    setCoins(user.coins ?? 5)
    if (Array.isArray(user.unlockedOfferIds)) {
      setRevealedContacts(user.unlockedOfferIds)
    }

    const today = new Date().toISOString().split('T')[0]
    if (user.lastClaimDate === today) {
      setClaimed(true)
    }

    setProfile({
      name: user.name,
      username: user.username || '',
      bio: user.bio || '',
      avatar: user.avatar || '',
      gender: user.gender || 'male',
    })

    setModal(null)
    setAuthReason('')
    showToast(`Xush kelibsiz, ${user.name}!`)
    window.dispatchEvent(new Event('swaply-auth-changed'))
    fetchData()
    fetchNotificationsAndSwaps()
  }

  function openSignInModal() {
    setAuthMode('login')
    setAuthReason('')
    setModal('auth')
  }

  function openRegisterModal() {
    setAuthMode('register')
    setAuthReason('')
    setModal('auth')
  }

  return (
    <div className="app-shell">
      <div aria-atomic="true" aria-live="polite" className="sr-only">
        {toastMessage}
      </div>

      {toastPresence.mounted && (
        <aside aria-label="Xabarnoma" className={`toast-message surface-card ${toastPresence.closing ? 'is-closing' : ''}`}>
          <span className="toast-check">
            <Sparkles aria-hidden="true" size={13} />
          </span>
          <span>{shownToast}</span>
        </aside>
      )}

      <div className="ambient-orb ambient-orb-left" />
      <div className="ambient-orb ambient-orb-right" />

      <Topbar
        avatar={profile.avatar}
        claimed={claimed}
        coins={coins}
        isLoggedIn={isLoggedIn}
        locale={locale}
        name={profile.name}
        notifications={notifications}
        onAdd={handleAddOfferClick}
        onClaim={handleClaimDailyCoin}
        onEditProfile={handleProfileClick}
        onLocaleChange={handleLocaleChange}
        onLogout={handleLogoutCleanup}
        onMarkNotificationsRead={handleMarkNotificationsRead}
        onOpenSwaps={() => {
          fetchNotificationsAndSwaps()
          setModal('mySwaps')
        }}
        onRegister={openRegisterModal}
        onSelectUser={openPublicProfile}
        onSignIn={openSignInModal}
        onWalletClick={handleWalletClick}
        pendingSwapsCount={pendingSwapsCount}
        role={authUser?.role}
        unreadNotificationsCount={unreadNotificationsCount}
        username={profile.username}
      />

      <div className="page-wrap">
        {announcement && (
          <div className="platform-announcement surface-card" role="status">
            <Megaphone size={14} />
            <span>{announcement}</span>
          </div>
        )}

        <Hero
          activeCategory={activeCategory}
          coinsClaimed={isLoggedIn && claimed}
          locale={locale}
          members={members}
          onAdd={handleAddOfferClick}
          onCategoryChange={(cat) => {
            setActiveCategory(cat)
            setOffersPage(1)
          }}
          onClaim={handleClaimDailyCoin}
          onSearchChange={(val) => {
            setSearch(val)
            setOffersPage(1)
          }}
          platformStats={platformStats}
          search={search}
        />

        {!isLoggedIn && (
          <section aria-labelledby="guest-banner-title" className="guest-banner surface-card">
            <div className="guest-banner-content">
              <span className="guest-banner-badge">
                <Sparkles size={13} /> Yangi a‘zolar uchun +5 bepul tanga
              </span>
              <h3 className="guest-banner-title" id="guest-banner-title">
                O‘z bilimlaringizni boshqalar bilan almashtiring!
              </h3>
              <p className="guest-banner-text">
                Hech qanday pul to‘lamasdan dasturlash, chet tillari, dizayn va boshqa sohalarda tajriba almashing.
                Boshlash uchun ro‘yxatdan o‘ting va 5 ta bepul tanga oling!
              </p>
            </div>
            <div className="guest-banner-actions">
              <button className="button button-primary" onClick={openRegisterModal} type="button">
                <UserPlus size={15} /> Ro‘yxatdan o‘tish
              </button>
              <button className="button button-cream" onClick={openSignInModal} type="button">
                <LogIn size={15} /> Kirish
              </button>
            </div>
          </section>
        )}

        <section aria-labelledby="offers-heading" className="offers-section" id="offers">
          <div className="offers-control-panel surface-card">
            <div className="platform-nav-tabs">
              <button
                className={`platform-tab-btn ${viewMode === 'offers' ? 'tab-btn-active' : ''}`}
                onClick={() => {
                  setViewMode('offers')
                  setFilterOnlyMine(false)
                  setOffersPage(1)
                }}
                type="button"
              >
                <Tag size={14} />
                <span>Barcha takliflar ({platformStats.activeOffers || offersPagination.total})</span>
              </button>

              <button
                className={`platform-tab-btn ${viewMode === 'favorites' ? 'tab-btn-active' : ''}`}
                onClick={() => {
                  setViewMode('favorites')
                  setOffersPage(1)
                }}
                type="button"
              >
                <Heart fill={favorites.length > 0 ? 'currentColor' : 'none'} size={14} />
                <span>Sevimlilar ({favorites.length})</span>
              </button>
            </div>

            <div className="gender-filter-bar">
              <div className="gender-filter-group">
                <span className="gender-filter-label">Filtr:</span>
                <div className="gender-filter-pills">
                  <button
                    className={`gender-pill ${genderFilter === 'all' ? 'active' : ''}`}
                    onClick={() => {
                      setGenderFilter('all')
                      setOffersPage(1)
                    }}
                    type="button"
                  >
                    Barchasi
                  </button>
                  <button
                    className={`gender-pill ${genderFilter === 'male' ? 'active' : ''}`}
                    onClick={() => {
                      setGenderFilter('male')
                      setOffersPage(1)
                    }}
                    type="button"
                  >
                    Erkaklar
                  </button>
                  <button
                    className={`gender-pill ${genderFilter === 'female' ? 'active' : ''}`}
                    onClick={() => {
                      setGenderFilter('female')
                      setOffersPage(1)
                    }}
                    type="button"
                  >
                    Ayollar
                  </button>
                </div>
              </div>

              <div className="extra-filter-controls">
                <select
                  aria-label="Joylashuv bo‘yicha filtr"
                  className="filter-select-pill"
                  onChange={(e) => {
                    setLocationFilter(e.target.value)
                    setOffersPage(1)
                  }}
                  value={locationFilter}
                >
                  <option value="all">Barcha hududlar</option>
                  {availableLocations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Saralash"
                  className="filter-select-pill"
                  onChange={(e) => {
                    setSortBy(e.target.value as 'newest' | 'rating' | 'verified')
                    setOffersPage(1)
                  }}
                  value={sortBy}
                >
                  <option value="newest">Eng yangilar</option>
                  <option value="rating">Top reyting</option>
                  <option value="verified">Tasdiqlanganlar</option>
                </select>
              </div>
            </div>
          </div>

          <div className="section-heading-row">
            <div>
              <div className="section-kicker">
                <span /> {viewMode === 'favorites' ? 'SAQLANGAN TAKLIFLAR' : 'SWAPLY HAMJAMIYATI'}
              </div>
              <h2 id="offers-heading">
                {viewMode === 'favorites' ? 'Saqlangan takliflaringiz' : text.listings}
                <span className="offer-count tabular-nums">
                  {String(offersPagination.total).padStart(2, '0')}
                </span>
              </h2>
            </div>
            <div className="listing-tools">
              {isLoggedIn && viewMode === 'offers' && (
                <button
                  aria-pressed={filterOnlyMine}
                  className={`my-offers-toggle ${filterOnlyMine ? 'my-offers-toggle-active' : ''}`}
                  onClick={() => {
                    setFilterOnlyMine(!filterOnlyMine)
                    setOffersPage(1)
                  }}
                  type="button"
                >
                  <Tag size={13} />
                  <span>Mening takliflarim</span>
                  <span className="my-offers-badge tabular-nums">{myOffersCount}</span>
                </button>
              )}
              <button
                aria-label="Ma’lumotlarni yangilash"
                className="refresh-icon-btn"
                disabled={isRefreshing}
                onClick={() => fetchData(true)}
                title="Ro‘yxatni yangilash"
                type="button"
              >
                <RefreshCw className={isRefreshing ? 'spin-icon' : ''} size={14} />
              </button>
              <span className="online-count tabular-nums">
                <span className="live-dot" /> {onlineCount > 0 ? `${onlineCount} online` : 'Jonli'}
              </span>
              <button
                aria-label="Qidirish"
                className="filter-button"
                onClick={() => document.querySelector<HTMLInputElement>('.search-field input')?.focus()}
                type="button"
              >
                <SlidersHorizontal aria-hidden="true" size={15} /> Qidiruv / Filtr
              </button>
            </div>
          </div>

          <div className="offers-grid">
            {displayedOffers.map((offer) => (
              <SkillCard
                isBookmarked={favorites.includes(offer.id)}
                isOwner={Boolean(authUser && offer.userId === authUser.id)}
                key={offer.id}
                locale={locale}
                offer={offer}
                onDelete={handleDeleteOffer}
                onEdit={handleEditOfferClick}
                onProposeSwap={handleOpenSwapProposal}
                onReport={(o) => handleOpenReport(o, undefined)}
                onShare={handleShareOffer}
                onStartChat={(o) => handleStartChat(o.userId, o.username)}
                onToggleBookmark={toggleBookmark}
                onTogglePause={handleTogglePauseOffer}
                onUnlock={handleUnlockContactClick}
                onViewAuthorProfile={openPublicProfile}
                revealed={revealedContacts.includes(offer.id)}
              />
            ))}
          </div>

          {offersPagination.totalPages > 1 && (
            <nav aria-label="Takliflar sahifalash" className="pagination-bar">
              <button
                className="pagination-btn"
                disabled={!offersPagination.hasPrev}
                onClick={() => changeOffersPage(offersPagination.page - 1)}
                type="button"
              >
                <ChevronLeft size={15} /> Oldingi
              </button>

              <div className="pagination-pages">
                {Array.from({ length: offersPagination.totalPages }, (_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === offersPagination.totalPages ||
                      Math.abs(p - offersPagination.page) <= 1
                  )
                  .map((pageNum, idx, arr) => {
                    const prev = arr[idx - 1]
                    const showEllipsis = prev && pageNum - prev > 1
                    return (
                      <span className="pagination-page-group" key={pageNum}>
                        {showEllipsis && <span className="pagination-ellipsis">…</span>}
                        <button
                          aria-current={pageNum === offersPagination.page ? 'page' : undefined}
                          className={`pagination-num ${pageNum === offersPagination.page ? 'active' : ''}`}
                          onClick={() => changeOffersPage(pageNum)}
                          type="button"
                        >
                          {pageNum}
                        </button>
                      </span>
                    )
                  })}
              </div>

              <button
                className="pagination-btn"
                disabled={!offersPagination.hasNext}
                onClick={() => changeOffersPage(offersPagination.page + 1)}
                type="button"
              >
                Keyingi <ChevronRight size={15} />
              </button>
            </nav>
          )}

          {displayedOffers.length === 0 && (
            <div className="empty-state">
              <Search aria-hidden="true" size={22} />
              <p>
                {viewMode === 'favorites'
                  ? 'Sizda hali saqlangan sevimli takliflar yo‘q. E‘lonlardagi saqlash tugmasini bosing.'
                  : filterOnlyMine
                  ? 'Siz hali taklif qo‘shmagansiz.'
                  : text.noResults}
              </p>
              {filterOnlyMine ? (
                <button className="button button-primary" onClick={handleAddOfferClick} type="button">
                  Birinchi taklifingizni qo‘shing <ArrowUpRight aria-hidden="true" size={14} />
                </button>
              ) : (
                <button
                  onClick={() => {
                    setSearch('')
                    setActiveCategory(text.all)
                    setGenderFilter('all')
                    setLocationFilter('all')
                    setSortBy('newest')
                    setFilterOnlyMine(false)
                    setViewMode('offers')
                    setOffersPage(1)
                  }}
                  type="button"
                >
                  Filtrlarni tozalash <ArrowUpRight aria-hidden="true" size={14} />
                </button>
              )}
            </div>
          )}
        </section>

        <footer className="site-footer">
          <a aria-label="Swaply bosh sahifaga" className="footer-brand" href="#top">
            <span className="brand-icon">
              <ArrowUpRight aria-hidden="true" size={16} />
            </span>{' '}
            swaply<span className="brand-dot">.</span>
          </a>
          <span>Vaqtingiz — eng qimmat valyuta.</span>

          <div className="footer-contact">
            <Mail aria-hidden="true" size={13} style={{ opacity: 0.7 }} />
            <span>{text.contactUs}:</span>
            <a className="footer-email-link" href="mailto:info@swaply.uz">
              info@swaply.uz
            </a>
          </div>

          <div className="footer-complaint">
            <button
              className="footer-complaint-btn"
              onClick={() => handleOpenReport()}
              type="button"
            >
              <Flag size={12} /> Shikoyat yoki taklif qoldirish
            </button>
          </div>

          <span className="footer-right">
            &copy; 2026 Swaply <span /> <Link href="/terms">Shartlar</Link> <span />{' '}
            <Link href="/privacy">Maxfiylik</Link>
          </span>
        </footer>
      </div>

      {/* ---------------- MODALLAR ---------------- */}
      {modal === 'auth' && (
        <AuthModal
          authReason={authReason}
          initialMode={authMode}
          onClose={() => {
            setModal(null)
            setAuthReason('')
          }}
          onDone={handleAuthDone}
        />
      )}

      {modal === 'offer' && (
        <OfferModal
          initialOffer={editingOffer}
          onClose={() => {
            setModal(null)
            setEditingOffer(null)
          }}
          onSave={saveOffer}
          userAvatar={profile.avatar}
          userGender={profile.gender}
          userName={profile.name}
          userUsername={profile.username}
        />
      )}

      {modal === 'profile' && (
        <ProfileModal
          avatar={profile.avatar}
          bio={profile.bio}
          coins={coins}
          createdAt={authUser?.createdAt}
          email={authUser?.email}
          gender={profile.gender}
          hideExternalContacts={Boolean(authUser?.hideExternalContacts)}
          myOffersCount={myOffersCount}
          name={profile.name}
          onClose={() => setModal(null)}
          onSave={saveProfile}
          username={profile.username}
        />
      )}

      {modal === 'confirmUnlock' && selectedOfferForUnlock && (
        <ConfirmUnlockModal
          offer={selectedOfferForUnlock}
          onCancel={() => {
            setModal(null)
            setSelectedOfferForUnlock(null)
          }}
          onConfirm={handleConfirmUnlock}
          onTopUp={() => setModal('wallet')}
          userCoins={coins}
        />
      )}

      {modal === 'securityNotice' && (
        <SecurityNoticeModal
          hasDirectChat={Boolean(unlockedConversationId)}
          onClose={() => {
            setModal(null)
            setUnlockedConversationId(null)
          }}
          onOpenDirectChat={() => {
            const convId = unlockedConversationId
            setModal(null)
            setUnlockedConversationId(null)
            if (convId) {
              router.push(`/chat?conversationId=${encodeURIComponent(convId)}`)
            } else if (selectedOfferForUnlock) {
              handleStartChat(selectedOfferForUnlock.userId, selectedOfferForUnlock.username)
            }
          }}
          targetName={selectedOfferForUnlock?.name}
        />
      )}

      {modal === 'report' && (
        <ReportModal
          onClose={() => {
            setModal(null)
            setReportTargetOffer(null)
            setReportTargetMember(null)
          }}
          onDone={(msg) => showToast(msg)}
          targetMember={reportTargetMember || undefined}
          targetOffer={reportTargetOffer || undefined}
        />
      )}

      {modal === 'wallet' && (
        <WalletModal
          coins={coins}
          onClose={() => setModal(null)}
          onTopUpSubmitted={handleTopUpSubmitted}
        />
      )}

      {modal === 'confirmDelete' && pendingDeleteOfferId && (
        <ConfirmActionModal
          busy={deleteBusy}
          confirmLabel="Ha, o‘chirilsin"
          description="Haqiqatan ham bu taklifni o‘chirmoqchimisiz? Bu amalni ortga qaytarib bo‘lmaydi."
          onClose={() => {
            if (deleteBusy) return
            setModal(null)
            setPendingDeleteOfferId(null)
          }}
          onConfirm={confirmDeleteOffer}
          title="Taklifni o‘chirish"
        />
      )}

      {modal === 'swapProposal' && selectedOfferForSwap && (
        <SwapProposalModal
          offer={selectedOfferForSwap}
          onClose={() => {
            setModal(null)
            setSelectedOfferForSwap(null)
          }}
          onSuccess={(msg) => {
            showToast(msg)
            fetchNotificationsAndSwaps()
          }}
        />
      )}

      {modal === 'mySwaps' && (
        <MySwapsModal
          onClose={() => setModal(null)}
          onStatusUpdated={(msg, newCoins) => {
            showToast(msg)
            if (typeof newCoins === 'number') {
              setCoins(newCoins)
              if (authUser) {
                const updated = { ...authUser, coins: newCoins }
                setAuthUser(updated)
                localStorage.setItem('swaply_user', JSON.stringify(updated))
              }
            }
            fetchNotificationsAndSwaps()
          }}
        />
      )}

      {modal === 'publicProfile' && selectedMember && (
        <PublicProfileModal
          currentUserId={authUser?.id}
          member={selectedMember}
          offers={offers}
          onClose={() => {
            setModal(null)
            setSelectedMember(null)
          }}
          onProposeSwap={handleOpenSwapProposal}
          onRatingUpdated={(msg) => {
            showToast(msg)
            fetchData()
          }}
          onReport={(m) => handleOpenReport(undefined, m)}
          onStartChat={(m, o) => handleStartChat(m.id || o?.userId, m.username || o?.username)}
          onUnlockContact={handleUnlockContactClick}
          revealedContacts={revealedContacts}
        />
      )}

      {isLoggedIn && (
        <Link
          aria-label="Swaply Chat"
          className="chat-quick-fab"
          href="/chat"
          title="Swaply 3-in-1 Chat"
        >
          <MessageSquare size={18} />
          {totalUnread > 0 && <span className="chat-fab-badge">{totalUnread}</span>}
        </Link>
      )}

      {showScrollTop && (
        <button
          aria-label="Yuqoriga qaytish"
          className="scroll-top-fab"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          title="Yuqoriga qaytish"
          type="button"
        >
          <ArrowUp size={18} />
        </button>
      )}
    </div>
  )
}
