'use client'

import { ArrowDown, ArrowLeftRight, ArrowUpRight, Check, Coins, Search, Sparkles, UsersRound, Zap } from 'lucide-react'
import type { Locale, MemberUser, PlatformStats } from './types'
import { copy } from './translations'
import { CATEGORIES, type Category } from '@/lib/categories'

export function Hero({
  locale,
  activeCategory,
  search,
  coinsClaimed,
  platformStats,
  members = [],
  onCategoryChange,
  onSearchChange,
  onClaim,
  onAdd,
}: {
  locale: Locale
  activeCategory: string
  search: string
  coinsClaimed: boolean
  platformStats?: PlatformStats
  members?: MemberUser[]
  onCategoryChange: (category: string) => void
  onSearchChange: (search: string) => void
  onClaim: () => void
  onAdd: () => void
}) {
  const text = copy[locale]
  const categoryKeys: Record<Locale, keyof Category> = { UZ: 'uz', RU: 'ru', EN: 'en' }
  const categories = CATEGORIES.map((c) => c[categoryKeys[locale]])

  const totalMembersCount = platformStats ? platformStats.totalMembers : members.length
  const membersDisplay = String(totalMembersCount)
  const swapsDisplay = platformStats ? String(platformStats.completedSwaps) : '0'
  const shownMembers = members.slice(0, 4)
  const extraMembersCount = Math.max(0, totalMembersCount - shownMembers.length)
  const demoBadgeLabel = locale === 'RU' ? 'Пример' : locale === 'EN' ? 'Example' : 'Namuna'
  const orbitText = {
    UZ: { design: 'UI/UX dizayn', english: 'Ingliz tili', rate: '1 soat / 1 soat' },
    RU: { design: 'UI/UX дизайн', english: 'Английский', rate: '1 час / 1 час' },
    EN: { design: 'UI/UX design', english: 'English', rate: '1 hour / 1 hour' },
  }[locale]

  return (
    <section aria-labelledby="hero-title" className="hero-grid" id="top">
      <div className="hero-main-card surface-card">
        <div className="hero-main-copy">
          <div className="eyebrow">
            <span className="eyebrow-dot" /> {text.heroEyebrow}
          </div>
          <h1 id="hero-title">
            {text.heroTitle}
            <span className="title-period">.</span>
          </h1>
          <p className="hero-description">{text.heroBody}</p>

          <label className="search-field">
            <Search aria-hidden="true" size={18} />
            <span className="sr-only">{text.search}</span>
            <input
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={text.search}
              type="search"
              value={search}
            />
            <span className="search-shortcut">Ctrl K</span>
          </label>

          <div aria-label="Skill kategoriyasi" className="category-row" role="group">
            {categories.map((category, index) => (
              <button
                aria-pressed={activeCategory === category}
                className={`category-pill ${activeCategory === category ? 'category-pill-active' : ''}`}
                key={category}
                onClick={() => onCategoryChange(category)}
                type="button"
              >
                {index === 0 && <Sparkles aria-hidden="true" size={13} />}
                {category}
              </button>
            ))}
          </div>

          <div className="hero-ctas">
            <button
              className="button button-cream hero-bonus"
              disabled={coinsClaimed}
              onClick={onClaim}
              type="button"
            >
              {coinsClaimed ? <Check aria-hidden="true" size={16} /> : <Zap aria-hidden="true" size={16} />}
              {coinsClaimed ? text.claimed : `${text.dailyCta} +1`}
              <Coins aria-hidden="true" size={14} />
            </button>
            <button className="button button-primary hero-add-button" onClick={onAdd} type="button">
              <span className="button-plus">+</span> {text.addCta} <ArrowUpRight aria-hidden="true" size={15} />
            </button>
          </div>
        </div>

        <div aria-label="Bir-birini to‘ldiradigan ko‘nikmalar" className="hero-art" id="how-it-works" role="img">
          <span className="orbit-demo-tag">{demoBadgeLabel}</span>
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-center-mark">
            <ArrowLeftRight aria-hidden="true" size={25} />
          </div>
          <div className="skill-orbit-card orbit-card-top">
            <span className="orbit-card-icon forest-icon">
              <Zap aria-hidden="true" size={14} />
            </span>
            <span>
              <strong>Figma</strong>
              <small>{orbitText.design}</small>
            </span>
          </div>
          <div className="skill-orbit-card orbit-card-bottom">
            <span className="orbit-card-icon cream-icon">
              <Sparkles aria-hidden="true" size={14} />
            </span>
            <span>
              <strong>{orbitText.english}</strong>
              <small>IELTS 8.0</small>
            </span>
          </div>
          <div className="art-caption">
            <UsersRound aria-hidden="true" size={14} /> {orbitText.rate}
          </div>
          <div className="art-floating-arrow">
            <ArrowDown aria-hidden="true" size={14} />
          </div>
        </div>
      </div>

      <aside aria-label="Swaply hamjamiyati" className="hero-side-column">
        <div className="community-card surface-card">
          <div className="community-card-top">
            <span className="live-dot" /> {text.availableNow}
          </div>
          <p className="community-number tabular-nums">{membersDisplay}</p>
          <p className="community-label">{text.members}</p>
          <div className="avatar-stack" aria-label="Swaply a’zolari">
            {shownMembers.length > 0 ? (
              shownMembers.map((member, index) => (
                <img
                  alt={member.name}
                  className="stacked-avatar"
                  key={member.id}
                  onError={(e) => {
                    e.currentTarget.src = '/placeholder-user.jpg'
                  }}
                  src={member.avatar || '/placeholder-user.jpg'}
                  style={{ zIndex: 4 - index }}
                />
              ))
            ) : (
              <img
                alt="Swaply a’zosi"
                className="stacked-avatar"
                src="/placeholder-user.jpg"
                style={{ zIndex: 4 }}
              />
            )}
            {extraMembersCount > 0 && <span className="avatar-more">+{extraMembersCount}</span>}
          </div>
          <div className="community-footer">
            <span>{platformStats?.activeOffers ?? 0} {text.activeOffers}</span>
            <ArrowUpRight aria-hidden="true" size={14} />
          </div>
        </div>

        <div className="impact-card surface-card">
          <div className="impact-icon">
            <ArrowLeftRight aria-hidden="true" size={16} />
          </div>
          <div className="impact-content">
            <p className="impact-stat tabular-nums">{swapsDisplay}</p>
            <p className="impact-label">{text.exchanges}</p>
          </div>
          <div aria-hidden="true" className="impact-sparkline">
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </aside>
    </section>
  )
}
