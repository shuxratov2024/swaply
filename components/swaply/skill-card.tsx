'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  Coins,
  Copy,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pause,
  Pencil,
  Phone,
  Play,
  Send,
  Share2,
  Star,
  Trash2,
  UnlockKeyhole,
} from 'lucide-react'
import { usePresence } from './use-presence'
import type { Locale, Offer } from './types'
import { copy } from './translations'

export function SkillCard({
  offer,
  locale,
  revealed,
  isOwner,
  isBookmarked,
  onUnlock,
  onEdit,
  onTogglePause,
  onDelete,
  onToggleBookmark,
  onViewAuthorProfile,
  onReport,
  onProposeSwap,
  onShare,
  onStartChat,
}: {
  offer: Offer
  locale: Locale
  revealed: boolean
  isOwner?: boolean
  isBookmarked?: boolean
  onUnlock: (offer: Offer) => void
  onEdit?: (offer: Offer) => void
  onTogglePause?: (offer: Offer) => void
  onDelete?: (offerId: string) => void
  onToggleBookmark?: (offerId: string) => void
  onViewAuthorProfile?: (offer: Offer) => void
  onReport?: (offer: Offer) => void
  onProposeSwap?: (offer: Offer) => void
  onShare?: (offer: Offer) => void
  onStartChat?: (offer: Offer) => void
}) {
  const [copied, setCopied] = useState(false)
  const [copiedUsername, setCopiedUsername] = useState(false)
  const [shared, setShared] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuPresence = usePresence(menuOpen)
  const menuRef = useRef<HTMLDivElement>(null)
  const text = copy[locale]

  const isUnlocked = revealed || isOwner
  const displayUsername = offer.username || offer.name.toLowerCase().replace(/\s+/g, '_')

  useEffect(() => {
    if (!menuOpen) return
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [menuOpen])

  function handleCopyUsername(e: React.MouseEvent) {
    e.stopPropagation()
    navigator.clipboard.writeText(`@${displayUsername}`)
    setCopiedUsername(true)
    setTimeout(() => setCopiedUsername(false), 1800)
  }

  function handleCopyContact() {
    const contacts: string[] = []
    if (offer.phone) contacts.push(`Tel: ${offer.phone}`)
    if (offer.telegram) contacts.push(`Telegram: ${offer.telegram}`)
    if (offer.whatsapp) contacts.push(`WhatsApp: ${offer.whatsapp}`)
    if (contacts.length === 0 && offer.contact) contacts.push(offer.contact)

    navigator.clipboard.writeText(contacts.join(' | '))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const rawTelegram = (offer.telegram || (offer.contact?.trim().startsWith('@') || offer.contact?.includes('t.me/') ? offer.contact : '')).trim()
  const telegramHref = rawTelegram
    ? rawTelegram.startsWith('http')
      ? rawTelegram
      : rawTelegram.startsWith('t.me/')
        ? `https://${rawTelegram}`
        : `https://t.me/${rawTelegram.replace(/^@/, '')}`
    : null
  const telegramLabel = rawTelegram
    ? rawTelegram.startsWith('http') || rawTelegram.startsWith('t.me/')
      ? 'Telegram'
      : rawTelegram.startsWith('@')
        ? rawTelegram
        : `@${rawTelegram}`
    : 'Telegram'

  const whatsappHref = offer.whatsapp
    ? offer.whatsapp.startsWith('http')
      ? offer.whatsapp
      : `https://wa.me/${offer.whatsapp.replace(/[^0-9]/g, '')}`
    : null

  const phoneHref = offer.phone ? `tel:${offer.phone.replace(/[^0-9+]/g, '')}` : null

  return (
    <article className={`offer-card surface-card ${isOwner ? 'offer-card-owner' : ''} ${offer.paused ? 'offer-card-paused' : ''}`}>
      <div className="offer-card-header">
        <button
          className="offer-user offer-user-btn"
          onClick={() => onViewAuthorProfile?.(offer)}
          title={`${offer.name} profilini ko‘rish`}
          type="button"
        >
          <div className="card-avatar-wrap">
            <img
              alt={`${offer.name} profili`}
              className="card-avatar"
              onError={(event) => {
                event.currentTarget.src = '/placeholder-user.jpg'
              }}
              src={offer.avatar || '/placeholder-user.jpg'}
            />
          </div>
          <div className="user-meta">
            <div className="user-name-line">
              <h3>{offer.name}</h3>
              {offer.verified && <BadgeCheck aria-label={text.verified} className="verified-icon" size={14} />}
              {offer.paused && <span className="paused-badge">To‘xtatilgan</span>}
            </div>
            <div className="user-subline">
              <span
                className="card-username-badge card-username-copy"
                onClick={handleCopyUsername}
                role="button"
                tabIndex={0}
                title={`@${displayUsername} nusxalash`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCopyUsername(e as unknown as React.MouseEvent)
                }}
              >
                @{displayUsername}
                {copiedUsername ? <Check size={10} /> : <Copy size={10} />}
              </span>
              <i />
              <span>
                <MapPin aria-hidden="true" size={11} /> {offer.location || 'Toshkent'}
              </span>
              {isOwner && <span className="owner-badge">Sizniki</span>}
            </div>
          </div>
        </button>

        <div className="card-header-actions">
          <button
            className="rating"
            onClick={(e) => {
              e.stopPropagation()
              onViewAuthorProfile?.(offer)
            }}
            title="Reyting va sharhlarni ko‘rish"
            type="button"
          >
            <Star aria-hidden="true" fill="currentColor" size={12} /> {offer.rating}
            {typeof offer.reviewsCount === 'number' && offer.reviewsCount > 0 && (
              <small style={{ opacity: 0.7 }}>({offer.reviewsCount})</small>
            )}
          </button>

          {onToggleBookmark && (
            <button
              aria-label={isBookmarked ? 'Sevimlilardan o‘chirish' : 'Sevimlilarga saqlash'}
              className={`card-bookmark-btn ${isBookmarked ? 'bookmarked' : ''}`}
              onClick={(e) => {
                e.stopPropagation()
                onToggleBookmark(offer.id)
              }}
              title={isBookmarked ? 'Sevimlilardan o‘chirish' : 'Sevimlilarga saqlash'}
              type="button"
            >
              <Heart fill={isBookmarked ? 'currentColor' : 'none'} size={14} />
            </button>
          )}

          <div className="card-more-wrap" ref={menuRef}>
            <button
              aria-expanded={menuOpen}
              aria-label="Qo‘shimcha amallar"
              className="card-report-btn"
              onClick={(e) => {
                e.stopPropagation()
                setMenuOpen((v) => !v)
              }}
              type="button"
            >
              <MoreHorizontal size={14} />
            </button>

            {menuPresence.mounted && (
              <div className={`card-action-menu surface-card popup-anim ${menuPresence.closing ? 'is-closing' : ''}`}>
                {onShare && (
                  <button
                    className="card-menu-item"
                    onClick={(e) => {
                      e.stopPropagation()
                      onShare(offer)
                      setShared(true)
                      setTimeout(() => setShared(false), 1800)
                      setMenuOpen(false)
                    }}
                    type="button"
                  >
                    {shared ? <Check size={13} /> : <Share2 size={13} />}
                    <span>Havolani nusxalash</span>
                  </button>
                )}

                {isOwner && onEdit && (
                  <button
                    className="card-menu-item"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMenuOpen(false)
                      onEdit(offer)
                    }}
                    type="button"
                  >
                    <Pencil size={13} />
                    <span>Tahrirlash</span>
                  </button>
                )}

                {isOwner && onTogglePause && (
                  <button
                    className="card-menu-item"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMenuOpen(false)
                      onTogglePause(offer)
                    }}
                    type="button"
                  >
                    {offer.paused ? <Play size={13} /> : <Pause size={13} />}
                    <span>{offer.paused ? 'Faollashtirish' : 'Vaqtincha to‘xtatish'}</span>
                  </button>
                )}

                {isOwner && onDelete && (
                  <button
                    className="card-menu-item is-danger"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMenuOpen(false)
                      onDelete(offer.id)
                    }}
                    type="button"
                  >
                    <Trash2 size={13} />
                    <span>O‘chirish</span>
                  </button>
                )}

                {!isOwner && onReport && (
                  <button
                    className="card-menu-item is-danger"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMenuOpen(false)
                      onReport(offer)
                    }}
                    type="button"
                  >
                    <Flag size={13} />
                    <span>Shikoyat qilish</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="offer-skills">
        <div className="skill-block">
          <div className="skill-label">
            <span className="skill-label-mark teach-mark">
              <ArrowUpRight size={12} />
            </span>
            {text.teach}
          </div>
          <div className="skill-value skill-value-teach">{offer.canTeach}</div>
        </div>
        <div className="skill-divider">
          <span />
        </div>
        <div className="skill-block">
          <div className="skill-label">
            <span className="skill-label-mark learn-mark">
              <ArrowDownLeft size={12} />
            </span>
            {text.learn}
          </div>
          <div className="skill-value skill-value-learn">{offer.wantsToLearn}</div>
        </div>
      </div>

      <p className="offer-description">{offer.description}</p>

      <div className="offer-card-footer">
        <span className="offer-category">{offer.category}</span>

        {isUnlocked ? (
          <div className="revealed-contacts-wrapper">
            {!isOwner && onStartChat && (offer.userId || offer.username) && (
              <button
                className="button button-primary start-chat-chip-btn"
                onClick={() => onStartChat(offer)}
                title="2 kishilik maxfiy Direct chatni ochish"
                type="button"
              >
                <MessageCircle size={13} />
                <span>{locale === 'RU' ? 'Написать в Direct' : locale === 'EN' ? 'Direct chat' : 'Directga yozish'}</span>
              </button>
            )}

            <div className="revealed-contact-links">
              {telegramHref && (
                <a
                  className="contact-chip chip-tg"
                  href={telegramHref}
                  rel="noopener noreferrer"
                  target="_blank"
                  title="Telegram orqali bog‘lanish"
                >
                  <Send size={11} />
                  <span>{telegramLabel}</span>
                </a>
              )}
              {whatsappHref && (
                <a
                  className="contact-chip chip-wa"
                  href={whatsappHref}
                  rel="noopener noreferrer"
                  target="_blank"
                  title="WhatsApp orqali bog‘lanish"
                >
                  <MessageCircle size={11} />
                  <span>WhatsApp</span>
                </a>
              )}
              {phoneHref && (
                <a className="contact-chip chip-phone" href={phoneHref} title="Qo‘ng‘iroq qilish">
                  <Phone size={11} />
                  <span>{offer.phone}</span>
                </a>
              )}
              {!telegramHref && !whatsappHref && !phoneHref && offer.contact && (
                <span className="contact-chip chip-default">
                  <span>{offer.contact}</span>
                </span>
              )}
            </div>

            {(telegramHref || whatsappHref || phoneHref) && (
              <button
                aria-label="Kontaktni nusxalash"
                className="copy-contact-button"
                onClick={handleCopyContact}
                title="Kontaktni nusxalash"
                type="button"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
              </button>
            )}
          </div>
        ) : (
          <div className="card-footer-cta-group">
            {onProposeSwap && !isOwner && (
              <button
                aria-label="Almashuv taklif qilish"
                className="button-swap-outline"
                onClick={() => onProposeSwap(offer)}
                title="Barter almashuv taklifi yuborish"
                type="button"
              >
                <ArrowLeftRight size={12} />
                <span>Taklif</span>
              </button>
            )}
            <button
              aria-label={`${offer.name} ${text.contact} (1 coin)`}
              className="button button-contact"
              onClick={() => onUnlock(offer)}
              type="button"
            >
              <UnlockKeyhole aria-hidden="true" size={13} /> {text.contact}{' '}
              <span className="contact-price">
                1 <Coins size={11} />
              </span>
            </button>
          </div>
        )}
      </div>
    </article>
  )
}
