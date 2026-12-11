'use client'

import { useEffect, useState } from 'react'
import { Bell, History, Loader2, Megaphone, Send, Users } from 'lucide-react'
import { adminGet, formatDateTime } from './admin-utils'

const SEGMENTS: Array<{ id: string; label: string; hint: string }> = [
  { id: 'all', label: 'Barcha a’zolar', hint: 'Bloklanmagan barcha foydalanuvchilar' },
  { id: 'new7d', label: 'Yangi a’zolar', hint: 'Oxirgi 7 kunda ro‘yxatdan o‘tganlar' },
  { id: 'noOffers', label: 'Taklifsiz a’zolar', hint: 'Hali birorta taklif joylamaganlar' },
  { id: 'inactive30d', label: 'Nofaol a’zolar', hint: '30 kundan beri kirmaganlar' },
  { id: 'verified', label: 'Tasdiqlanganlar', hint: 'Belgisi bor a’zolar' },
  { id: 'unverified', label: 'Tasdiqlanmaganlar', hint: 'Hali tasdiqlanmagan a’zolar' },
  { id: 'staff', label: 'Jamoa', hint: 'Admin va supporterlar' },
  { id: 'username', label: 'Bitta a’zo', hint: 'Username bo‘yicha aniq bir foydalanuvchi' },
]

const TEMPLATES = [
  { title: 'Yangi imkoniyat!', body: 'Swaply’da yangi funksiya ishga tushdi. Hoziroq kirib sinab ko‘ring.' },
  { title: 'Birinchi taklifingizni joylang', body: 'Nimani o‘rgata olasiz? Taklif joylang va birinchi almashuvingizni boshlang.' },
  { title: 'Sizni sog‘indik', body: 'Siz yo‘qligingizda ko‘plab yangi takliflar paydo bo‘ldi. Qaytib ko‘ring!' },
  { title: 'Texnik ishlar', body: 'Bugun 02:00–03:00 oralig‘ida platformada texnik ishlar olib boriladi.' },
]

export function BroadcastTab({
  logs,
  busy,
  onAction,
}: {
  logs: Array<{ id: string; action: string; actorUsername: string; target: string; details?: string; createdAt: string }>
  busy: boolean
  onAction: (payload: Record<string, unknown>, successMessage: string) => Promise<boolean>
}) {
  const [segment, setSegment] = useState('all')
  const [username, setUsername] = useState('')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [count, setCount] = useState<number | null>(null)
  const [counting, setCounting] = useState(false)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    let alive = true
    setCounting(true)
    const timer = window.setTimeout(() => {
      adminGet<{ count: number }>({ view: 'audience', segment, username: segment === 'username' ? username : undefined })
        .then((res) => alive && setCount(res.count))
        .catch(() => alive && setCount(null))
        .finally(() => alive && setCounting(false))
    }, 250)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [segment, username])

  const history = logs.filter((l) => l.action === 'Ommaviy bildirishnoma yuborildi' || l.action === 'Shaxsiy xabar yuborildi')
  const segmentInfo = SEGMENTS.find((s) => s.id === segment)

  async function send() {
    const ok = await onAction(
      { action: 'broadcastSegment', title, body, segment, username: segment === 'username' ? username : undefined },
      `Bildirishnoma ${count ?? ''} ta a’zoga yuborildi`
    )
    setConfirming(false)
    if (ok) {
      setTitle('')
      setBody('')
    }
  }

  return (
    <div className="adm-grid-2-1">
      <section className="admin-panel-card surface-card">
        <div className="adm-card-head">
          <h3>
            <Megaphone size={16} /> Yangi xabarnoma
          </h3>
        </div>

        <form
          className="adm-form"
          onSubmit={(e) => {
            e.preventDefault()
            if (!count) return
            setConfirming(true)
          }}
        >
          <label className="adm-label">Auditoriya</label>
          <div className="adm-segment-grid">
            {SEGMENTS.map((s) => (
              <button
                className={`adm-segment-card ${segment === s.id ? 'active' : ''}`}
                key={s.id}
                onClick={() => {
                  setSegment(s.id)
                  setConfirming(false)
                }}
                type="button"
              >
                <strong>{s.label}</strong>
                <small>{s.hint}</small>
              </button>
            ))}
          </div>

          {segment === 'username' && (
            <input
              className="form-control"
              onChange={(e) => setUsername(e.target.value)}
              placeholder="@username"
              value={username}
            />
          )}

          <div className="adm-audience-pill">
            <Users size={14} />
            {counting ? (
              <Loader2 className="spin-icon" size={13} />
            ) : (
              <span>
                <strong className="tabular-nums">{count ?? 0}</strong> ta a’zo oladi · {segmentInfo?.label}
              </span>
            )}
          </div>

          <label className="adm-label" htmlFor="bc-title">
            Sarlavha <small>{title.length}/120</small>
          </label>
          <input
            className="form-control"
            id="bc-title"
            maxLength={120}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Muhim yangilik"
            required
            value={title}
          />
          <label className="adm-label" htmlFor="bc-body">
            Xabar matni <small>{body.length}/400</small>
          </label>
          <textarea
            className="form-control"
            id="bc-body"
            maxLength={400}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Foydalanuvchilarga ilovadagi bildirishnomalar bo‘limida ko‘rinadi..."
            required
            rows={4}
            value={body}
          />

          <div className="adm-template-row">
            <span className="adm-muted">Shablonlar:</span>
            {TEMPLATES.map((t) => (
              <button
                className="admin-filter-pill"
                key={t.title}
                onClick={() => {
                  setTitle(t.title)
                  setBody(t.body)
                }}
                type="button"
              >
                {t.title}
              </button>
            ))}
          </div>

          {confirming ? (
            <div className="adm-callout is-warn">
              <Bell size={16} />
              <div>
                <strong>{count} ta a’zoga yuborilsinmi?</strong>
                <p>Yuborilgan xabarni qaytarib olib bo‘lmaydi.</p>
                <div className="adm-inline-actions">
                  <button className="button button-primary" disabled={busy} onClick={send} type="button">
                    {busy ? <Loader2 className="spin-icon" size={14} /> : <Send size={14} />} Ha, yuborish
                  </button>
                  <button className="admin-action-pill" onClick={() => setConfirming(false)} type="button">
                    Bekor
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button className="button button-primary" disabled={busy || !count} type="submit">
              <Send size={14} /> Yuborishga tayyorlash
            </button>
          )}
        </form>
      </section>

      <div className="adm-stack">
        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <Bell size={16} /> Ko‘rinishi
            </h3>
          </div>
          <div className="adm-notif-preview">
            <span className="adm-notif-icon">
              <Bell size={15} />
            </span>
            <div>
              <strong>{title || 'Sarlavha'}</strong>
              <p>{body || 'Xabar matni shu yerda ko‘rinadi.'}</p>
              <small>hozirgina · Swaply</small>
            </div>
          </div>
        </section>

        <section className="admin-panel-card surface-card">
          <div className="adm-card-head">
            <h3>
              <History size={16} /> Yuborilganlar tarixi
            </h3>
          </div>
          {history.length === 0 ? (
            <p className="adm-empty">Hali xabarnoma yuborilmagan</p>
          ) : (
            <ul className="adm-timeline">
              {history.slice(0, 15).map((l) => (
                <li key={l.id}>
                  <span className="adm-dot is-ok" />
                  <div>
                    <strong>{l.details || l.action}</strong>
                    <small>
                      {l.target} · @{l.actorUsername} · {formatDateTime(l.createdAt)}
                    </small>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
