'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  Check,
  ChevronDown,
  Coins,
  Globe2,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  Shield,
  User,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react'
import type { AppNotification, Locale, MemberUser, UserRole } from './types'
import { copy } from './translations'
import { useSocket } from './socket-context'

const ADMIN_URL = (process.env.NEXT_PUBLIC_ADMIN_URL || 'https://admin.swaply.uz').replace(/\/$/, '')

export function Topbar({
  coins,
  claimed,
  name,
  username,
  avatar,
  role,
  locale,
  isLoggedIn,
  pendingSwapsCount = 0,
  notifications = [],
  unreadNotificationsCount = 0,
  onLocaleChange,
  onClaim,
  onAdd,
  onEditProfile,
  onSignIn,
  onRegister,
  onLogout,
  onWalletClick,
  onSelectUser,
  onOpenSwaps,
  onMarkNotificationsRead,
}: {
  coins: number
  claimed: boolean
  name: string
  username?: string
  avatar: string
  role?: UserRole
  locale: Locale
  isLoggedIn: boolean
  pendingSwapsCount?: number
  notifications?: AppNotification[]
  unreadNotificationsCount?: number
  onLocaleChange: (locale: Locale) => void
  onClaim: () => void
  onAdd: () => void
  onEditProfile: () => void
  onSignIn: () => void
  onRegister: () => void
  onLogout: () => void
  onWalletClick?: () => void
  onSelectUser?: (member: MemberUser) => void
  onOpenSwaps?: () => void
  onMarkNotificationsRead?: () => void
}) {
  const text = copy[locale]
  const { totalUnread } = useSocket()
  const [headerSearch, setHeaderSearch] = useState('')
  const [searchResults, setSearchResults] = useState<MemberUser[]>([])
  const [showDropdown, setShowDropdown] = useState(false)
  const [showNotifs, setShowNotifs] = useState(false)
  const [showAccountMenu, setShowAccountMenu] = useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)
  const accountRef = useRef<HTMLDivElement>(null)
  const mobileSearchInputRef = useRef<HTMLInputElement>(null)

  const isStaff = role === 'admin' || role === 'supporter'

  useEffect(() => {
    const clean = headerSearch.trim()
    if (!clean || clean.length < 2) {
      setSearchResults([])
      setShowDropdown(false)
      setSearching(false)
      return
    }

    const controller = new AbortController()
    setSearching(true)

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/users?query=${encodeURIComponent(clean)}`, {
          signal: controller.signal,
        })
        const data = await res.json()
        if (Array.isArray(data.users)) {
          setSearchResults(data.users)
          setShowDropdown(true)
        }
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setSearchResults([])
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false)
        }
      }
    }, 220)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [headerSearch])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false)
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifs(false)
      }
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setShowAccountMenu(false)
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setShowDropdown(false)
        setShowNotifs(false)
        setShowAccountMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  return (
    <header className="topbar-wrap">
      <nav aria-label="Asosiy navigatsiya" className="topbar">
        <a aria-label="Swaply bosh sahifa" className="brand" href="#top">
          <span className="brand-icon">
            <ArrowUpRight aria-hidden="true" size={18} strokeWidth={2.5} />
          </span>
          <span className="brand-name">
            swaply<span className="brand-dot">.</span>
          </span>
          <span className="brand-tag">{text.skillBarter}</span>
        </a>

        <div
          className={`header-user-search-wrap ${mobileSearchOpen ? 'is-mobile-open' : ''}`}
          ref={dropdownRef}
        >
          <div className="header-search-input-box">
            <Search className="header-search-icon" size={14} />
            <input
              className="header-search-input"
              onChange={(e) => setHeaderSearch(e.target.value)}
              onFocus={() => {
                if (searchResults.length > 0) setShowDropdown(true)
              }}
              placeholder="A’zo qidirish (@username, Ism)..."
              ref={mobileSearchInputRef}
              type="text"
              value={headerSearch}
            />
            {(headerSearch || mobileSearchOpen) && (
              <button
                aria-label="Qidiruvni yopish"
                className="header-clear-search"
                onClick={() => {
                  setHeaderSearch('')
                  setShowDropdown(false)
                  setMobileSearchOpen(false)
                }}
                type="button"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {showDropdown && (
            <div className="header-search-dropdown surface-card">
              <div className="dropdown-heading">
                <span>Topilgan a’zolar ({searchResults.length})</span>
              </div>

              {searchResults.length === 0 ? (
                <div className="dropdown-empty">
                  {searching ? 'Qidirilmoqda...' : 'Foydalanuvchi topilmadi'}
                </div>
              ) : (
                <div className="dropdown-list">
                  {searchResults.slice(0, 6).map((user) => (
                    <button
                      className="dropdown-user-item dropdown-user-btn"
                      key={user.id}
                      onClick={() => {
                        onSelectUser?.(user)
                        setShowDropdown(false)
                      }}
                      type="button"
                    >
                      <img
                        alt={user.name}
                        className="dropdown-user-avatar"
                        onError={(e) => {
                          e.currentTarget.src = '/placeholder-user.jpg'
                        }}
                        src={user.avatar || '/placeholder-user.jpg'}
                      />
                      <div className="dropdown-user-meta">
                        <div className="dropdown-user-name">
                          <strong>{user.name}</strong>
                        </div>
                        <span className="dropdown-user-username">@{user.username}</span>
                      </div>
                      <div className="dropdown-user-skills">
                        {user.skillsTeach && user.skillsTeach.length > 0 && (
                          <span className="dropdown-teach-badge">{user.skillsTeach[0]}</span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="topbar-actions">
          <button
            aria-expanded={mobileSearchOpen}
            aria-label="A’zo qidirish"
            className={`topbar-icon-pill mobile-search-toggle ${mobileSearchOpen ? 'is-active' : ''}`}
            onClick={() => {
              setMobileSearchOpen((prev) => {
                const next = !prev
                if (next) {
                  window.setTimeout(() => mobileSearchInputRef.current?.focus(), 40)
                }
                return next
              })
            }}
            title="A’zo qidirish"
            type="button"
          >
            <Search size={14} />
          </button>

          {isLoggedIn && (
            <Link
              aria-label="Swaply Chat"
              className="topbar-icon-pill"
              href="/chat"
              title="Swaply Chat"
            >
              <MessageSquare size={14} />
              <span className="topbar-pill-text">Chat</span>
              {totalUnread > 0 && (
                <span className="topbar-badge-count tabular-nums">{totalUnread}</span>
              )}
            </Link>
          )}

          {isLoggedIn && (
            <div className="notif-wrap" ref={notifRef}>
              <button
                aria-label="Bildirishnomalar"
                className="topbar-icon-pill notif-bell-btn"
                onClick={() => setShowNotifs((v) => !v)}
                title="Bildirishnomalar"
                type="button"
              >
                <Bell size={14} />
                {(unreadNotificationsCount + pendingSwapsCount) > 0 && (
                  <span className="topbar-badge-count tabular-nums">
                    {unreadNotificationsCount + pendingSwapsCount}
                  </span>
                )}
              </button>

              {showNotifs && (
                <div className="notif-dropdown surface-card">
                  <div className="notif-dropdown-header">
                    <strong>Bildirishnomalar</strong>
                    {unreadNotificationsCount > 0 && onMarkNotificationsRead && (
                      <button
                        className="otp-link-btn"
                        onClick={() => onMarkNotificationsRead()}
                        type="button"
                      >
                        O‘qilgan qilish
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="dropdown-empty">Hozircha bildirishnomalar yo‘q</div>
                  ) : (
                    <div className="notif-list">
                      {notifications.slice(0, 8).map((n) => (
                        <div className={`notif-item ${n.read ? 'is-read' : 'is-unread'}`} key={n.id}>
                          <strong>{n.title}</strong>
                          <p>{n.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {isLoggedIn && (
            <div
              className="wallet-pill"
              aria-label={`${text.wallet}: ${coins} ${text.coinLabel}`}
              onClick={onWalletClick}
              role="button"
              tabIndex={0}
              title="Hamyon va tangalar"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onWalletClick?.()
                }
              }}
            >
              <span className="coin-icon">
                <Coins aria-hidden="true" size={15} />
              </span>
              <span className="coin-count tabular-nums">{coins}</span>
              <span className="coin-label">{text.coinLabel}</span>
              <span className="wallet-divider" />
              <button
                aria-label={claimed ? text.claimed : text.dailyBonus}
                className="wallet-bonus"
                disabled={claimed}
                onClick={(e) => {
                  e.stopPropagation()
                  onClaim()
                }}
                title={claimed ? 'Bugun olingan' : 'Kunlik +1 tanga'}
                type="button"
              >
                {claimed ? <Check aria-hidden="true" size={13} /> : <Plus aria-hidden="true" size={13} />}
                <span>{claimed ? text.claimed : text.dailyBonus}</span>
              </button>
            </div>
          )}

          <button
            className={`button button-primary nav-add ${!isLoggedIn ? 'nav-add-guest' : ''}`}
            onClick={onAdd}
            type="button"
          >
            <Plus aria-hidden="true" size={15} /> {text.addOffer}
          </button>

          <div
            aria-label={text.language}
            className={`language-switcher ${isLoggedIn ? 'language-switcher-auth' : ''}`}
            role="group"
          >
            <Globe2 aria-hidden="true" size={14} />
            {(['UZ', 'RU', 'EN'] as Locale[]).map((option) => (
              <button
                aria-pressed={locale === option}
                className={locale === option ? 'language-active' : ''}
                key={option}
                onClick={() => onLocaleChange(option)}
                type="button"
              >
                {option}
              </button>
            ))}
          </div>

          {isLoggedIn ? (
            <div className="account-menu-wrap" ref={accountRef}>
              <button
                aria-expanded={showAccountMenu}
                aria-label={`Hisob menyusi, ${name}`}
                className="profile-trigger"
                onClick={() => setShowAccountMenu((v) => !v)}
                type="button"
              >
                <img
                  alt={`${name} profili`}
                  className="topbar-avatar"
                  onError={(event) => {
                    event.currentTarget.src = '/placeholder-user.jpg'
                  }}
                  src={avatar || '/placeholder-user.jpg'}
                />
                <span className="profile-name">{name || 'Foydalanuvchi'}</span>
                <ChevronDown aria-hidden="true" className="profile-chevron" size={14} />
              </button>

              {showAccountMenu && (
                <div className="account-dropdown surface-card">
                  <div className="account-dropdown-head">
                    <strong>{name}</strong>
                    <span>@{username || 'user'}</span>
                  </div>

                  <button
                    className="account-menu-item"
                    onClick={() => {
                      setShowAccountMenu(false)
                      onEditProfile()
                    }}
                    type="button"
                  >
                    <User size={14} />
                    <span>Profilim</span>
                  </button>

                  {onOpenSwaps && (
                    <button
                      className="account-menu-item"
                      onClick={() => {
                        setShowAccountMenu(false)
                        onOpenSwaps()
                      }}
                      type="button"
                    >
                      <ArrowLeftRight size={14} />
                      <span>Almashuvlarim</span>
                      {pendingSwapsCount > 0 && (
                        <span className="account-menu-badge tabular-nums">{pendingSwapsCount}</span>
                      )}
                    </button>
                  )}

                  {onWalletClick && (
                    <button
                      className="account-menu-item"
                      onClick={() => {
                        setShowAccountMenu(false)
                        onWalletClick()
                      }}
                      type="button"
                    >
                      <Wallet size={14} />
                      <span>Hamyon ({coins})</span>
                    </button>
                  )}

                  {isStaff && (
                    <a
                      className="account-menu-item"
                      href={ADMIN_URL}
                      onClick={() => setShowAccountMenu(false)}
                    >
                      <Shield size={14} />
                      <span>Admin Console</span>
                    </a>
                  )}

                  <div className="account-menu-lang-row">
                    <span>Til:</span>
                    <div>
                      {(['UZ', 'RU', 'EN'] as Locale[]).map((option) => (
                        <button
                          className={locale === option ? 'is-active' : ''}
                          key={option}
                          onClick={() => onLocaleChange(option)}
                          type="button"
                        >
                          {option}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="account-menu-divider" />

                  <button
                    className="account-menu-item is-danger"
                    onClick={() => {
                      setShowAccountMenu(false)
                      onLogout()
                    }}
                    type="button"
                  >
                    <LogOut size={14} />
                    <span>Chiqish</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="guest-auth-group">
              <button aria-label={text.signIn} className="signin-trigger" onClick={onSignIn} type="button">
                <LogIn aria-hidden="true" size={14} />
                <span>{text.signIn}</span>
              </button>
              <button
                aria-label="Ro‘yxatdan o‘tish"
                className="button button-primary signup-cta-pill"
                onClick={onRegister}
                type="button"
              >
                <UserPlus aria-hidden="true" size={13} />
                <span className="signup-cta-full">Ro‘yxatdan o‘tish</span>
                <span className="signup-cta-short">Qo‘shilish</span>
              </button>
            </div>
          )}
        </div>
      </nav>
    </header>
  )
}
