'use client'

import { useEffect, useState } from 'react'
import {
  Ban,
  BadgeCheck,
  Bell,
  Clock,
  Coins,
  CreditCard,
  Flag,
  History,
  Loader2,
  LogOut,
  Mail,
  MessageSquare,
  Phone,
  Send,
  ShieldAlert,
  Star,
  StickyNote,
  X,
} from 'lucide-react'
import { usePresence } from '../use-presence'
import {
  PROVIDER_LABELS,
  SWAP_STATUS_LABELS,
  TX_STATUS_LABELS,
  TX_TYPE_LABELS,
  adminGet,
  formatDate,
  formatDateTime,
  formatUzs,
  timeAgo,
} from './admin-utils'

export type DrawerUser = {
  id: number
  name: string
  username: string
  email: string
  avatar?: string
  role?: string
  verified?: boolean
  banned?: boolean
  banReason?: string
  bannedUntil?: string
  adminNote?: string
  lastLoginAt?: string
  authProvider?: string
  coins?: number
  phone?: string
  telegram?: string
  whatsapp?: string
  createdAt?: string
  offersCount?: number
  reportsCount?: number
}

type Detail = {
  transactions: Array<{
    id: string
    type: string
    coinsDelta: number
    amountUzs: number
    status: string
    note?: string
    provider?: string
    createdAt: string
  }>
  swaps: Array<{
    id: string
    offerCanTeach: string
    proposedSkill: string
    senderUsername: string
    receiverUsername: string
    status: string
    createdAt: string
  }>
  reportsAgainst: Array<{ id: string; reasonTitle: string; description: string; status: string; reporterUsername?: string; createdAt: string }>
  reportsFiled: Array<{ id: string; reasonTitle: string; targetUsername?: string; targetName?: string; status: string; createdAt: string }>
  reviewsReceived: Array<{ id: string; rating: number; comment: string; reviewerUsername: string; createdAt: string }>
  reviewsGiven: Array<{ id: string; rating: number; comment: string; targetUsername: string; createdAt: string }>
  avgRating: number | null
  messagesSent: number
  coinsSpent: number
  totalPaidUzs: number
  unlockedCount: number
  favoritesCount: number
  adminHistory: Array<{ id: string; action: string; actorUsername: string; details?: string; createdAt: string }>
  sessionsRevokedAt?: string
}

type Section = 'overview' | 'activity' | 'moderation' | 'actions'

const BAN_DURATIONS = [
  { days: 1, label: '1 kun' },
  { days: 3, label: '3 kun' },
  { days: 7, label: '7 kun' },
  { days: 30, label: '30 kun' },
  { days: 0, label: 'Muddatsiz' },
]

export function UserDrawer({
  user,
  isMainAdmin,
  onClose,
  onAction,
  busy,
}: {
  user: DrawerUser | null
  isMainAdmin: boolean
  onClose: () => void
  onAction: (payload: Record<string, unknown>, successMessage: string) => Promise<boolean>
  busy: boolean
}) {
  const presence = usePresence(Boolean(user), 240)
  const [shown, setShown] = useState<DrawerUser | null>(user)
  if (user && user !== shown) setShown(user)

  const [section, setSection] = useState<Section>('overview')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [detailError, setDetailError] = useState('')
  const [note, setNote] = useState('')
  const [banReason, setBanReason] = useState('')
  const [banDays, setBanDays] = useState(7)
  const [msgTitle, setMsgTitle] = useState('')
  const [msgBody, setMsgBody] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    let alive = true
    setDetailError('')
    adminGet<{ detail: Detail }>({ view: 'user', userId })
      .then((res) => alive && setDetail(res.detail))
      .catch((e: Error) => alive && setDetailError(e.message))
    return () => {
      alive = false
    }
  }, [userId, reloadKey])

  useEffect(() => {
    if (!userId) return
    setSection('overview')
    setDetail(null)
    setBanReason('')
    setMsgTitle('')
    setMsgBody('')
  }, [userId])

  useEffect(() => {
    setNote(user?.adminNote || '')
  }, [user?.adminNote, userId])

  useEffect(() => {
    if (!user) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [user, onClose])

  if (!presence.mounted || !shown) return null
  const u = shown

  async function run(payload: Record<string, unknown>, msg: string) {
    const ok = await onAction(payload, msg)
    if (ok) setReloadKey((k) => k + 1)
    return ok
  }

  const sections: Array<{ id: Section; label: string }> = [
    { id: 'overview', label: 'Umumiy' },
    { id: 'activity', label: 'Faollik' },
    { id: 'moderation', label: `Moderatsiya${detail?.reportsAgainst.length ? ` (${detail.reportsAgainst.length})` : ''}` },
    { id: 'actions', label: 'Amallar' },
  ]

  return (
    <div className={`adm-drawer-root ${presence.closing ? 'is-closing' : ''}`}>
      <div aria-hidden="true" className="adm-drawer-backdrop" onClick={onClose} />
      <aside aria-label={`${u.name} profili`} aria-modal="true" className="adm-drawer" role="dialog">
        <header className="adm-drawer-head">
          <img
            alt=""
            className="adm-drawer-avatar"
            onError={(e) => {
              e.currentTarget.src = '/placeholder-user.jpg'
            }}
            src={u.avatar || '/placeholder-user.jpg'}
          />
          <div className="adm-drawer-title">
            <h2>
              {u.name} {u.verified && <BadgeCheck className="inline-verified" size={16} />}
            </h2>
            <span>
              @{u.username} · ID {u.id}
            </span>
            <div className="adm-chip-row">
              <span className={`adm-chip role-${u.role || 'user'}`}>{u.role || 'user'}</span>
              {u.banned ? (
                <span className="adm-chip is-danger">
                  Bloklangan{u.bannedUntil ? ` · ${formatDate(u.bannedUntil)} gacha` : ''}
                </span>
              ) : (
                <span className="adm-chip is-ok">Faol</span>
              )}
              <span className="adm-chip">{PROVIDER_LABELS[u.authProvider || 'email'] || u.authProvider}</span>
            </div>
          </div>
          <button aria-label="Yopish" className="adm-icon-btn" onClick={onClose} type="button">
            <X size={18} />
          </button>
        </header>

        <nav className="adm-drawer-tabs">
          {sections.map((s) => (
            <button
              className={section === s.id ? 'active' : ''}
              key={s.id}
              onClick={() => setSection(s.id)}
              type="button"
            >
              {s.label}
            </button>
          ))}
        </nav>

        <div className="adm-drawer-body">
          {detailError && <div className="admin-auth-error">{detailError}</div>}

          {section === 'overview' && (
            <>
              {u.banned && (
                <div className="adm-callout is-danger">
                  <ShieldAlert size={16} />
                  <div>
                    <strong>Hisob bloklangan</strong>
                    <p>
                      {u.banReason ? `Sabab: ${u.banReason}. ` : ''}
                      {u.bannedUntil ? `${formatDateTime(u.bannedUntil)} da avtomatik ochiladi.` : 'Muddatsiz blok.'}
                    </p>
                  </div>
                </div>
              )}
              <div className="adm-stat-grid">
                <div>
                  <span>Tanga balansi</span>
                  <strong className="tabular-nums">{u.coins ?? 0}</strong>
                </div>
                <div>
                  <span>Takliflar</span>
                  <strong className="tabular-nums">{u.offersCount ?? 0}</strong>
                </div>
                <div>
                  <span>Reyting</span>
                  <strong className="tabular-nums">
                    {detail?.avgRating !== null && detail?.avgRating !== undefined ? (
                      <>
                        <Star size={13} /> {detail.avgRating}
                      </>
                    ) : (
                      '—'
                    )}
                  </strong>
                </div>
                <div>
                  <span>Shikoyatlar</span>
                  <strong className="tabular-nums">{u.reportsCount ?? 0}</strong>
                </div>
                <div>
                  <span>To‘lagan</span>
                  <strong className="tabular-nums">{detail ? formatUzs(detail.totalPaidUzs) : '…'}</strong>
                </div>
                <div>
                  <span>Chat xabarlari</span>
                  <strong className="tabular-nums">{detail?.messagesSent ?? '…'}</strong>
                </div>
              </div>

              <dl className="adm-kv">
                <dt>
                  <Mail size={13} /> Email
                </dt>
                <dd>{u.email}</dd>
                {u.phone && (
                  <>
                    <dt>
                      <Phone size={13} /> Telefon
                    </dt>
                    <dd>{u.phone}</dd>
                  </>
                )}
                {u.telegram && (
                  <>
                    <dt>
                      <Send size={13} /> Telegram
                    </dt>
                    <dd>{u.telegram}</dd>
                  </>
                )}
                <dt>
                  <Clock size={13} /> Ro‘yxatdan o‘tgan
                </dt>
                <dd>{formatDateTime(u.createdAt)}</dd>
                <dt>
                  <Clock size={13} /> Oxirgi kirish
                </dt>
                <dd>
                  {u.lastLoginAt ? `${formatDateTime(u.lastLoginAt)} (${timeAgo(u.lastLoginAt)})` : 'Qayd etilmagan'}
                </dd>
                <dt>
                  <Coins size={13} /> Ochilgan kontaktlar
                </dt>
                <dd>{detail?.unlockedCount ?? '…'} ta · Sevimlilar: {detail?.favoritesCount ?? '…'}</dd>
              </dl>

              <form
                className="adm-note-form"
                onSubmit={(e) => {
                  e.preventDefault()
                  run({ action: 'setUserNote', userId: u.id, note }, 'Ichki eslatma saqlandi')
                }}
              >
                <label htmlFor="adm-user-note">
                  <StickyNote size={13} /> Ichki eslatma (faqat jamoaga ko‘rinadi)
                </label>
                <textarea
                  className="form-control"
                  id="adm-user-note"
                  maxLength={1000}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Masalan: 12-dekabr kuni ogohlantirildi, to‘lov cheki tekshirilmoqda..."
                  rows={3}
                  value={note}
                />
                <button className="admin-action-pill" disabled={busy || note === (u.adminNote || '')} type="submit">
                  Saqlash
                </button>
              </form>
            </>
          )}

          {section === 'activity' && (
            <>
              <h4 className="adm-subhead">
                <CreditCard size={13} /> Tranzaksiyalar
              </h4>
              {!detail ? (
                <Loader2 className="spin-icon" size={18} />
              ) : detail.transactions.length === 0 ? (
                <p className="adm-empty">Tranzaksiyalar yo‘q</p>
              ) : (
                <ul className="adm-timeline">
                  {detail.transactions.map((t) => (
                    <li key={t.id}>
                      <span className={`adm-dot ${t.coinsDelta >= 0 ? 'is-ok' : 'is-warn'}`} />
                      <div>
                        <strong>
                          {TX_TYPE_LABELS[t.type] || t.type}{' '}
                          <span className="tabular-nums">
                            {t.coinsDelta > 0 ? `+${t.coinsDelta}` : t.coinsDelta} tanga
                          </span>
                          {t.amountUzs > 0 && <span className="adm-muted"> · {formatUzs(t.amountUzs)}</span>}
                        </strong>
                        <small>
                          {TX_STATUS_LABELS[t.status] || t.status}
                          {t.provider ? ` · ${PROVIDER_LABELS[t.provider] || t.provider}` : ''} · {formatDateTime(t.createdAt)}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <h4 className="adm-subhead">
                <MessageSquare size={13} /> Almashuvlar
              </h4>
              {!detail ? null : detail.swaps.length === 0 ? (
                <p className="adm-empty">Almashuvlar yo‘q</p>
              ) : (
                <ul className="adm-timeline">
                  {detail.swaps.map((s) => (
                    <li key={s.id}>
                      <span className={`adm-dot status-${s.status}`} />
                      <div>
                        <strong>
                          {s.offerCanTeach} ⇄ {s.proposedSkill}
                        </strong>
                        <small>
                          @{s.senderUsername} → @{s.receiverUsername} · {SWAP_STATUS_LABELS[s.status] || s.status} ·{' '}
                          {formatDate(s.createdAt)}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <h4 className="adm-subhead">
                <Star size={13} /> Olingan sharhlar
              </h4>
              {!detail ? null : detail.reviewsReceived.length === 0 ? (
                <p className="adm-empty">Sharhlar yo‘q</p>
              ) : (
                <ul className="adm-timeline">
                  {detail.reviewsReceived.map((r) => (
                    <li key={r.id}>
                      <span className="adm-dot is-ok" />
                      <div>
                        <strong>
                          {'★'.repeat(r.rating)}
                          <span className="adm-muted">{'★'.repeat(5 - r.rating)}</span> — @{r.reviewerUsername}
                        </strong>
                        <small>
                          {r.comment} · {formatDate(r.createdAt)}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {section === 'moderation' && (
            <>
              <h4 className="adm-subhead">
                <Flag size={13} /> Unga qarshi shikoyatlar
              </h4>
              {!detail ? (
                <Loader2 className="spin-icon" size={18} />
              ) : detail.reportsAgainst.length === 0 ? (
                <p className="adm-empty">Shikoyatlar yo‘q</p>
              ) : (
                <ul className="adm-timeline">
                  {detail.reportsAgainst.map((r) => (
                    <li key={r.id}>
                      <span className={`adm-dot ${r.status === 'pending' ? 'is-danger' : 'is-ok'}`} />
                      <div>
                        <strong>{r.reasonTitle}</strong>
                        <small>
                          {r.description} · @{r.reporterUsername || 'mehmon'} · {formatDate(r.createdAt)} ·{' '}
                          {r.status === 'pending' ? 'Ochiq' : r.status === 'reviewed' ? 'Ko‘rib chiqilmoqda' : 'Hal qilingan'}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <h4 className="adm-subhead">
                <Flag size={13} /> U yuborgan shikoyatlar
              </h4>
              {!detail ? null : detail.reportsFiled.length === 0 ? (
                <p className="adm-empty">Yo‘q</p>
              ) : (
                <ul className="adm-timeline">
                  {detail.reportsFiled.map((r) => (
                    <li key={r.id}>
                      <span className="adm-dot" />
                      <div>
                        <strong>{r.reasonTitle}</strong>
                        <small>
                          {r.targetUsername ? `@${r.targetUsername}` : r.targetName || 'Platforma'} · {formatDate(r.createdAt)}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <h4 className="adm-subhead">
                <History size={13} /> Boshqaruv tarixi
              </h4>
              {!detail ? null : detail.adminHistory.length === 0 ? (
                <p className="adm-empty">Hali hech qanday amal bajarilmagan</p>
              ) : (
                <ul className="adm-timeline">
                  {detail.adminHistory.map((l) => (
                    <li key={l.id}>
                      <span className="adm-dot" />
                      <div>
                        <strong>{l.action}</strong>
                        <small>
                          @{l.actorUsername}
                          {l.details ? ` · ${l.details}` : ''} · {formatDateTime(l.createdAt)}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {section === 'actions' && (
            <>
              <form
                className="adm-action-card"
                onSubmit={async (e) => {
                  e.preventDefault()
                  const ok = await run({ action: 'notifyUser', userId: u.id, title: msgTitle, body: msgBody }, 'Xabar yuborildi')
                  if (ok) {
                    setMsgTitle('')
                    setMsgBody('')
                  }
                }}
              >
                <h4>
                  <Bell size={14} /> Shaxsiy bildirishnoma yuborish
                </h4>
                <input
                  className="form-control"
                  maxLength={120}
                  onChange={(e) => setMsgTitle(e.target.value)}
                  placeholder="Sarlavha"
                  required
                  value={msgTitle}
                />
                <textarea
                  className="form-control"
                  maxLength={400}
                  onChange={(e) => setMsgBody(e.target.value)}
                  placeholder="Xabar matni"
                  required
                  rows={3}
                  value={msgBody}
                />
                <button className="button button-primary" disabled={busy} type="submit">
                  <Send size={14} /> Yuborish
                </button>
              </form>

              {isMainAdmin && (
                <>
                  {u.banned ? (
                    <div className="adm-action-card">
                      <h4>
                        <Ban size={14} /> Blokdan chiqarish
                      </h4>
                      <p className="adm-hint">Foydalanuvchiga blok olib tashlangani haqida bildirishnoma boradi.</p>
                      <button
                        className="button button-primary"
                        disabled={busy}
                        onClick={() => run({ action: 'setBan', userId: u.id, banned: false }, 'Blokdan chiqarildi')}
                        type="button"
                      >
                        Blokdan chiqarish
                      </button>
                    </div>
                  ) : (
                    <form
                      className="adm-action-card is-danger"
                      onSubmit={(e) => {
                        e.preventDefault()
                        run(
                          { action: 'setBan', userId: u.id, banned: true, reason: banReason, days: banDays },
                          banDays ? `${banDays} kunga bloklandi` : 'Muddatsiz bloklandi'
                        )
                      }}
                    >
                      <h4>
                        <Ban size={14} /> Bloklash
                      </h4>
                      <div className="adm-segmented is-small">
                        {BAN_DURATIONS.map((d) => (
                          <button
                            className={banDays === d.days ? 'active' : ''}
                            key={d.days}
                            onClick={() => setBanDays(d.days)}
                            type="button"
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                      <input
                        className="form-control"
                        maxLength={300}
                        onChange={(e) => setBanReason(e.target.value)}
                        placeholder="Sabab (foydalanuvchiga ko‘rsatiladi)"
                        value={banReason}
                      />
                      <p className="adm-hint">
                        Bloklanganda barcha faol sessiyalar yakunlanadi. Muddatli blok vaqti tugagach avtomatik ochiladi.
                      </p>
                      <button className="button adm-btn-danger" disabled={busy} type="submit">
                        <Ban size={14} /> Bloklash
                      </button>
                    </form>
                  )}

                  <div className="adm-action-card">
                    <h4>
                      <LogOut size={14} /> Barcha qurilmalardan chiqarish
                    </h4>
                    <p className="adm-hint">
                      Hisob o‘g‘irlangan deb gumon qilinsa ishlating. Foydalanuvchi qaytadan kirishi kerak bo‘ladi.
                      {detail?.sessionsRevokedAt ? ` Oxirgi marta: ${formatDateTime(detail.sessionsRevokedAt)}.` : ''}
                    </p>
                    <button
                      className="admin-action-pill danger"
                      disabled={busy}
                      onClick={() => run({ action: 'revokeSessions', userId: u.id }, 'Barcha sessiyalar yakunlandi')}
                      type="button"
                    >
                      <LogOut size={13} /> Sessiyalarni yakunlash
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
