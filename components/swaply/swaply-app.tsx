'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUp,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronDown,
  Flag,
  Heart,
  LogIn,
  Mail,
  MapPin,
  MessageSquare,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  UserPlus,
  Users,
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
} from './types'
import { CATEGORIES as CATEGORIES_LIB } from '@/lib/categories'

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

const initialOffers: Offer[] = [
  {
    id: 'offer-1',
    name: 'Malika Saidova',
    username: 'malika_design',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=85',
    language: 'UZ',
    rating: '4.9',
    verified: true,
    canTeach: 'UI/UX dizayn',
    wantsToLearn: 'Ingliz tili',
    category: 'UI/UX & 3D',
    description: '3 yillik tajribam bor. Figma’da portfolio va real loyiha ustida birga ishlaymiz.',
    location: 'Toshkent, Chilonzor',
    gender: 'female',
    contact: '@malika_design',
    telegram: '@malika_design',
    phone: '+998 90 111 22 33',
  },
  {
    id: 'offer-2',
    name: 'Azizbek Rahimov',
    username: 'aziz_codes',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=85',
    language: 'UZ',
    rating: '5.0',
    verified: true,
    canTeach: 'React & Next.js',
    wantsToLearn: 'Video montaj',
    category: 'IT & Dasturlash',
    description: 'Frontend’da ishga kirishga tayyorlayman. Siz bilan amaliy loyiha qurishga tayyorman.',
    location: 'Toshkent, Yunusobod',
    gender: 'male',
    contact: '@aziz_codes',
    telegram: '@aziz_codes',
    whatsapp: '+998 93 456 78 90',
  },
  {
    id: 'offer-3',
    name: 'Sofia Petrova',
    username: 'sofia_speaks',
    avatar: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?auto=format&fit=crop&w=160&q=85',
    language: 'RU',
    rating: '4.8',
    canTeach: 'IELTS speaking',
    wantsToLearn: '3D Blender',
    category: 'Ingliz tili / IELTS',
    description: 'IELTS 8.0 sohibasi. Speaking klub va talaffuz mashg‘ulotlarini olib boraman.',
    location: 'Samarqand',
    gender: 'female',
    contact: '@sofia_speaks',
    telegram: '@sofia_speaks',
    phone: '+998 97 888 77 66',
  },
  {
    id: 'offer-4',
    name: 'Javohir Ergashev',
    username: 'javohir_frames',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=160&q=85',
    language: 'UZ',
    rating: '4.9',
    verified: true,
    canTeach: 'Mobilografiya',
    wantsToLearn: 'Python asoslari',
    category: 'Mobilografiya',
    description: 'Telefon bilan cinematic video olish sirlarini ochaman. Ko‘chada amaliy suratga olamiz.',
    location: 'Toshkent, Mirzo Ulug‘bek',
    gender: 'male',
    contact: '@javohir_frames',
    telegram: '@javohir_frames',
    phone: '+998 94 333 44 55',
  },
  {
    id: 'offer-5',
    name: 'Nargiza Usmonova',
    username: 'nargiza_creates',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=160&q=85',
    language: 'UZ',
    rating: '5.0',
    verified: true,
    canTeach: 'Grafik dizayn',
    wantsToLearn: 'SMM strategiya',
    category: 'UI/UX & 3D',
    description: 'Brending va vizual tizimlarni noldan yaratishni o‘rgataman. Birga moodboard qilamiz.',
    location: 'Farg‘ona',
    gender: 'female',
    contact: '@nargiza_creates',
    telegram: '@nargiza_creates',
    whatsapp: '+998 90 999 00 11',
  },
  {
    id: 'offer-6',
    name: 'Timur Aliyev',
    username: 'timur_talks',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=85',
    language: 'EN',
    rating: '4.7',
    canTeach: 'Rus tili',
    wantsToLearn: 'Git & GitHub',
    category: 'IT & Dasturlash',
    description: 'Native rus tilida so‘zlashuvchiman. Haftada ikki marta erkin muloqot qilamiz.',
    location: 'Toshkent, Mirobod',
    gender: 'male',
    contact: '@timur_talks',
    telegram: '@timur_talks',
    phone: '+998 91 222 33 44',
  },
]

export function SwaplyApp({
  initialOffers: ssrOffers,
  initialMembers: ssrMembers,
  initialStats: ssrStats,
}: {
  initialOffers?: Offer[]
  initialMembers?: MemberUser[]
  initialStats?: PlatformStats
} = {}) {
  const router = useRouter()
  const { totalUnread, onlineCount, subscribeNotifications } = useSocket()
  const [locale, setLocale] = useState<Locale>('UZ')
  const [offers, setOffers] = useState<Offer[]>(ssrOffers && ssrOffers.length > 0 ? ssrOffers : initialOffers)
  const [members, setMembers] = useState<MemberUser[]>(ssrMembers || [])
  const [platformStats, setPlatformStats] = useState<PlatformStats>(
    ssrStats || {
      totalMembers: ssrMembers?.length || 0,
      activeOffers: ssrOffers?.length || initialOffers.length,
      completedSwaps: 0,
    }
  )
  const [coins, setCoins] = useState(0)
  const [claimed, setClaimed] = useState(false)
  const [revealedContacts, setRevealedContacts] = useState<string[]>([])
  const [favorites, setFavorites] = useState<string[]>([])
  const [activeCategory, setActiveCategory] = useState(copy.UZ.all)
  const [filterOnlyMine, setFilterOnlyMine] = useState(false)
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all')
  const [locationFilter, setLocationFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<'newest' | 'rating' | 'verified'>('newest')
  const [visibleLimit, setVisibleLimit] = useState(9)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [showScrollTop, setShowScrollTop] = useState(false)
  const [viewMode, setViewMode] = useState<'offers' | 'members' | 'favorites'>('offers')
  const [search, setSearch] = useState('')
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
  const [reportTargetOffer, setReportTargetOffer] = useState<Offer | null>(null)
  const [reportTargetMember, setReportTargetMember] = useState<MemberUser | null>(null)

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authReason, setAuthReason] = useState<string>('')
  const [toastMessage, setToastMessage] = useState('')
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

  async function fetchData(showFeedback = false) {
    if (showFeedback) setIsRefreshing(true)
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('swaply_token') : null
      const [offersRes, usersRes] = await Promise.all([
        fetch('/api/offers', {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }),
        fetch('/api/users'),
      ])

      if (offersRes.ok) {
        const offersData = await offersRes.json()
        if (Array.isArray(offersData.offers) && offersData.offers.length > 0) {
          setOffers(offersData.offers)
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
      console.warn('Data fetch error, using local fallback:', err)
    } finally {
      if (showFeedback) setIsRefreshing(false)
    }
  }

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
      if (e.key === 'Escape' && modal) {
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
    const savedUser = localStorage.getItem('swaply_user')
    const savedToken = localStorage.getItem('swaply_token')

    if (savedUser && savedToken) {
      try {
        const user = JSON.parse(savedUser) as AuthUser
        setAuthUser(user)
        setIsLoggedIn(true)
        setCoins(user.coins ?? 0)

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

        fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${savedToken}` },
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (data?.user) {
              setAuthUser(data.user)
              setCoins(data.user.coins ?? 0)
              if (Array.isArray(data.user.unlockedOfferIds)) {
                setRevealedContacts(data.user.unlockedOfferIds)
              }
              if (Array.isArray(data.user.favoriteOfferIds)) {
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
                      Authorization: `Bearer ${savedToken}`,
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
                  setFavorites(data.user.favoriteOfferIds)
                }
              }
              if (data.user.lastClaimDate === today) {
                setClaimed(true)
              }
              fetchData()
              fetchNotificationsAndSwaps()
              setProfile({
                name: data.user.name,
                username: data.user.username || '',
                bio: data.user.bio || '',
                avatar: data.user.avatar || '',
                gender: data.user.gender || 'male',
              })
              localStorage.setItem('swaply_user', JSON.stringify(data.user))
            } else {
              handleLogoutCleanup()
            }
          })
          .catch(() => {})
      } catch {
        handleLogoutCleanup()
      }
    } else {
      setCoins(0)
      setIsLoggedIn(false)
      setAuthUser(null)
    }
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

  const visibleOffers = useMemo(() => {
    const normalizedQuery = search.trim().toLocaleLowerCase()

    let list = offers

    if (viewMode === 'favorites') {
      list = list.filter((o) => favorites.includes(o.id))
    }

    const filtered = list.filter((offer) => {
      if (filterOnlyMine && authUser) {
        if (offer.userId !== authUser.id) return false
      }

      if (genderFilter !== 'all') {
        if (offer.gender !== genderFilter) return false
      }

      if (locationFilter !== 'all') {
        if (!offer.location?.toLowerCase().includes(locationFilter.toLowerCase())) return false
      }

      const selectedCategoryIndex = CATEGORIES_LIB.findIndex(
      (c) => c.id === activeCategory || c.name === activeCategory || c.uz === activeCategory || c.ru === activeCategory || c.en === activeCategory
    )
    const matchesCategory =
        viewMode === 'favorites' ||
        selectedCategoryIndex <= 0 ||
        CATEGORIES_LIB[selectedCategoryIndex - 1]?.uz === offer.category ||
        CATEGORIES_LIB[selectedCategoryIndex - 1]?.ru === offer.category ||
        CATEGORIES_LIB[selectedCategoryIndex - 1]?.en === offer.category ||
        offer.category === activeCategory

      const searchable =
        `${offer.name} @${offer.username || ''} ${offer.canTeach} ${offer.wantsToLearn} ${offer.category} ${offer.description} ${offer.location || ''}`.toLocaleLowerCase()
      return matchesCategory && (!normalizedQuery || searchable.includes(normalizedQuery))
    })

    if (sortBy === 'rating') {
      return [...filtered].sort((a, b) => parseFloat(b.rating || '0') - parseFloat(a.rating || '0'))
    }
    if (sortBy === 'verified') {
      return [...filtered].sort((a, b) => Number(Boolean(b.verified)) - Number(Boolean(a.verified)))
    }
    return filtered
  }, [activeCategory, categories, offers, search, filterOnlyMine, genderFilter, locationFilter, sortBy, authUser, viewMode, favorites])

  const displayedOffers = useMemo(() => {
    if (search.trim() || filterOnlyMine || viewMode === 'favorites') {
      return visibleOffers
    }
    return visibleOffers.slice(0, visibleLimit)
  }, [visibleOffers, visibleLimit, search, filterOnlyMine, viewMode])

  const visibleMembers = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^@/, '')

    let list = members

    if (genderFilter !== 'all') {
      list = list.filter((m) => m.gender === genderFilter)
    }

    if (!q) return list

    return list.filter((m) => {
      const nameMatch = m.name.toLowerCase().includes(q)
      const usernameMatch = m.username.toLowerCase().includes(q)
      const bioMatch = m.bio.toLowerCase().includes(q)
      const locMatch = m.location?.toLowerCase().includes(q)
      const teachMatch = m.skillsTeach?.some((s) => s.toLowerCase().includes(q))
      const learnMatch = m.skillsLearn?.some((s) => s.toLowerCase().includes(q))
      return nameMatch || usernameMatch || bioMatch || locMatch || teachMatch || learnMatch
    })
  }, [members, search, genderFilter])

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
      showToast('Kontakt allaqachon ochilgan')
      return
    }

    // Tasdiqlash dialogini ochish:
    setSelectedOfferForUnlock(offer)
    setModal('confirmUnlock')
  }

  // Tasdiqlash modalida "Ha, ochilsin (-1 tanga)" bosilganda:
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
                    contact: data.contact.contact || item.contact,
                    phone: data.contact.phone,
                    telegram: data.contact.telegram,
                    whatsapp: data.contact.whatsapp,
                  }
                : item
            )
          )
        }

        setRevealedContacts((prev) =>
          prev.includes(selectedOfferForUnlock.id) ? prev : [...prev, selectedOfferForUnlock.id]
        )
        showToast(`${selectedOfferForUnlock.name} kontakt ma’lumotlari ochildi!`)

        // 15 soniyalik xavfsizlik eslatmasini ochish!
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

      {toastMessage && (
        <aside aria-label="Xabarnoma" className="toast-message surface-card">
          <span className="toast-check">
            <Sparkles aria-hidden="true" size={13} />
          </span>
          <span>{toastMessage}</span>
        </aside>
      )}

      <div className="ambient-orb ambient-orb-left" />
      <div className="ambient-orb ambient-orb-right" />

      <div className="page-wrap">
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

        <Hero
          activeCategory={activeCategory}
          coinsClaimed={isLoggedIn && claimed}
          locale={locale}
          onAdd={handleAddOfferClick}
          onCategoryChange={setActiveCategory}
          onClaim={handleClaimDailyCoin}
          onSearchChange={setSearch}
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

        <section aria-labelledby="main-view-heading" className="offers-section" id="offers">
          <div className="platform-nav-tabs">
            <button
              className={`platform-tab-btn ${viewMode === 'offers' ? 'tab-btn-active' : ''}`}
              onClick={() => {
                setViewMode('offers')
                setFilterOnlyMine(false)
              }}
              type="button"
            >
              <Tag size={14} />
              <span>Barcha takliflar ({offers.length})</span>
            </button>

            <button
              className={`platform-tab-btn ${viewMode === 'members' ? 'tab-btn-active' : ''}`}
              onClick={() => setViewMode('members')}
              type="button"
            >
              <Users size={14} />
              <span>A‘zolarni qidirish ({members.length})</span>
            </button>

            <button
              className={`platform-tab-btn ${viewMode === 'favorites' ? 'tab-btn-active' : ''}`}
              onClick={() => setViewMode('favorites')}
              type="button"
            >
              <Heart fill={favorites.length > 0 ? 'currentColor' : 'none'} size={14} />
              <span>Sevimlilar ({favorites.length})</span>
            </button>
          </div>

          <div className="gender-filter-bar">
            <span className="gender-filter-label">Filtr:</span>
            <div className="gender-filter-pills">
              <button
                className={`gender-pill ${genderFilter === 'all' ? 'active' : ''}`}
                onClick={() => setGenderFilter('all')}
                type="button"
              >
                Barchasi
              </button>
              <button
                className={`gender-pill ${genderFilter === 'male' ? 'active' : ''}`}
                onClick={() => setGenderFilter('male')}
                type="button"
              >
                Erkaklar
              </button>
              <button
                className={`gender-pill ${genderFilter === 'female' ? 'active' : ''}`}
                onClick={() => setGenderFilter('female')}
                type="button"
              >
                Ayollar
              </button>
            </div>

            {viewMode !== 'members' && (
              <div className="extra-filter-controls">
                <select
                  aria-label="Joylashuv bo‘yicha filtr"
                  className="filter-select-pill"
                  onChange={(e) => setLocationFilter(e.target.value)}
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
                  onChange={(e) => setSortBy(e.target.value as 'newest' | 'rating' | 'verified')}
                  value={sortBy}
                >
                  <option value="newest">Eng yangilar</option>
                  <option value="rating">Top reyting</option>
                  <option value="verified">Tasdiqlanganlar</option>
                </select>
              </div>
            )}
          </div>

          <div className="section-heading-row">
            <div>
              <div className="section-kicker">
                <span />{' '}
                {viewMode === 'members'
                  ? 'HAMJAMIYAT A‘ZOLARI'
                  : viewMode === 'favorites'
                  ? 'SAQLANGAN TAKLIFLAR'
                  : 'SWAPLY HAMJAMIYATI'}
              </div>
              <h2 id="offers-heading">
                {viewMode === 'members'
                  ? 'Foydalanuvchilar qidiruv platformasi'
                  : viewMode === 'favorites'
                  ? 'Saqlangan takliflaringiz'
                  : text.listings}
                <span className="offer-count tabular-nums">
                  {String(viewMode === 'members' ? visibleMembers.length : visibleOffers.length).padStart(2, '0')}
                </span>
              </h2>
            </div>
            <div className="listing-tools">
              {isLoggedIn && viewMode === 'offers' && (
                <button
                  aria-pressed={filterOnlyMine}
                  className={`my-offers-toggle ${filterOnlyMine ? 'my-offers-toggle-active' : ''}`}
                  onClick={() => setFilterOnlyMine(!filterOnlyMine)}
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

          {viewMode === 'members' ? (
            <>
              <div className="members-grid">
                {visibleMembers.map((member) => (
                  <article className="member-card surface-card" key={member.id || member.username}>
                    <div className="member-card-header">
                      <img
                        alt={`${member.name} rasmi`}
                        className="member-card-avatar"
                        onError={(e) => {
                          e.currentTarget.src = '/placeholder-user.jpg'
                        }}
                        src={member.avatar || '/placeholder-user.jpg'}
                      />
                      <div className="member-card-meta">
                        <div className="member-name-row">
                          <h4>{member.name}</h4>
                          {member.verified && <BadgeCheck className="verified-icon" size={14} />}
                        </div>
                        <div className="member-username-row">@{member.username}</div>
                        <div className="member-loc-row">
                          <MapPin size={11} /> {member.location || 'Toshkent'}
                        </div>
                      </div>
                      <div className="member-card-actions-top">
                        <button
                          className="member-report-btn"
                          onClick={() => handleOpenReport(undefined, member)}
                          title="Foydalanuvchi ustidan shikoyat qilish"
                          type="button"
                        >
                          <Flag size={12} />
                        </button>
                        <span className="rating tabular-nums">
                          <Star fill="currentColor" size={11} /> {member.rating || '5.0'}
                          {typeof member.reviewsCount === 'number' && member.reviewsCount > 0 && (
                            <small style={{ opacity: 0.7 }}>({member.reviewsCount})</small>
                          )}
                        </span>
                      </div>
                    </div>

                    <p className="member-card-bio">
                      {member.bio || 'Hozircha foydalanuvchi o‘zi haqida izoh qoldirmagan.'}
                    </p>

                    <div className="member-skills-section">
                      {member.skillsTeach && member.skillsTeach.length > 0 && (
                        <div className="member-skill-row">
                          <span className="member-skill-label teach">
                            <ArrowUpRight size={11} /> O‘rgatadi:
                          </span>
                          <span className="member-skill-text">{member.skillsTeach[0]}</span>
                        </div>
                      )}
                      {member.skillsLearn && member.skillsLearn.length > 0 && (
                        <div className="member-skill-row">
                          <span className="member-skill-label learn">
                            <ArrowDownLeft size={11} /> O‘rganadi:
                          </span>
                          <span className="member-skill-text">{member.skillsLearn[0]}</span>
                        </div>
                      )}
                    </div>

                    <div className="member-card-footer">
                      <span className="member-offers-count">
                        <Tag size={11} /> {member.offersCount || 0} ta taklif
                      </span>
                      <button
                        className="button button-contact"
                        onClick={() => openPublicProfile(member)}
                        type="button"
                      >
                        Profilni ko‘rish <ArrowUpRight size={12} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {visibleMembers.length === 0 && (
                <div className="empty-state">
                  <Search aria-hidden="true" size={22} />
                  <p>«{search}» bo‘yicha hech qanday a‘zo topilmadi.</p>
                  <button onClick={() => setSearch('')} type="button">
                    Qidiruvni tozalash <ArrowUpRight aria-hidden="true" size={14} />
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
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

              {displayedOffers.length < visibleOffers.length && (
                <div className="load-more-wrap">
                  <button
                    className="button button-cream load-more-btn"
                    onClick={() => setVisibleLimit((prev) => prev + 9)}
                    type="button"
                  >
                    <ChevronDown size={16} />
                    Yana ko‘proq ko‘rsatish ({visibleOffers.length - displayedOffers.length} ta qoldi)
                  </button>
                </div>
              )}

              {visibleOffers.length === 0 && (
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
                      }}
                      type="button"
                    >
                      Filtrlarni tozalash <ArrowUpRight aria-hidden="true" size={14} />
                    </button>
                  )}
                </div>
              )}
            </>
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
            <a className="footer-email-link" href="mailto:swaplyuz@google.com">
              swaplyuz@google.com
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
        <SecurityNoticeModal onClose={() => setModal(null)} />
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
