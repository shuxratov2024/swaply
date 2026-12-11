'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { CornerDownLeft, Layers, Search, User } from 'lucide-react'
import { usePresence } from '../use-presence'

export type PaletteCommand = {
  id: string
  label: string
  hint?: string
  group: string
  icon?: typeof Search
  run: () => void
}

/** Ctrl/⌘ + K — bo'limlar, foydalanuvchilar va takliflar bo'yicha tezkor qidiruv. */
export function CommandPalette({
  open,
  onClose,
  commands,
  users,
  offers,
  onOpenUser,
  onOpenOffer,
}: {
  open: boolean
  onClose: () => void
  commands: PaletteCommand[]
  users: Array<{ id: number; name: string; username: string; email: string; banned?: boolean }>
  offers: Array<{ id: string; canTeach: string; wantsToLearn: string; userUsername: string }>
  onOpenUser: (id: number) => void
  onOpenOffer: (id: string) => void
}) {
  const presence = usePresence(open, 160)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) {
      setQ('')
      setActive(0)
      window.setTimeout(() => inputRef.current?.focus(), 20)
    }
  }, [open])

  const items = useMemo<PaletteCommand[]>(() => {
    const clean = q.trim().toLowerCase().replace(/^@/, '')
    const cmd = commands.filter((c) => !clean || `${c.label} ${c.hint || ''}`.toLowerCase().includes(clean))
    if (!clean) return cmd
    const userHits: PaletteCommand[] = users
      .filter((u) => `${u.name} ${u.username} ${u.email}`.toLowerCase().includes(clean))
      .slice(0, 6)
      .map((u) => ({
        id: `user-${u.id}`,
        label: u.name,
        hint: `@${u.username}${u.banned ? ' · bloklangan' : ''}`,
        group: 'Foydalanuvchilar',
        icon: User,
        run: () => onOpenUser(u.id),
      }))
    const offerHits: PaletteCommand[] = offers
      .filter((o) => `${o.canTeach} ${o.wantsToLearn} ${o.userUsername}`.toLowerCase().includes(clean))
      .slice(0, 5)
      .map((o) => ({
        id: `offer-${o.id}`,
        label: `${o.canTeach} → ${o.wantsToLearn}`,
        hint: `@${o.userUsername}`,
        group: 'Takliflar',
        icon: Layers,
        run: () => onOpenOffer(o.id),
      }))
    return [...cmd, ...userHits, ...offerHits]
  }, [q, commands, users, offers, onOpenUser, onOpenOffer])

  useEffect(() => {
    setActive(0)
  }, [q])

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  if (!presence.mounted) return null

  function choose(item: PaletteCommand | undefined) {
    if (!item) return
    onClose()
    item.run()
  }

  let lastGroup = ''
  return (
    <div className={`adm-palette-root ${presence.closing ? 'is-closing' : ''}`}>
      <div aria-hidden="true" className="adm-drawer-backdrop" onClick={onClose} />
      <div aria-label="Tezkor qidiruv" aria-modal="true" className="adm-palette" role="dialog">
        <div className="adm-palette-input">
          <Search size={16} />
          <input
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((a) => Math.min(items.length - 1, a + 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((a) => Math.max(0, a - 1))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                choose(items[active])
              } else if (e.key === 'Escape') {
                onClose()
              }
            }}
            placeholder="Bo‘lim, foydalanuvchi yoki taklif qidiring..."
            ref={inputRef}
            value={q}
          />
          <kbd>Esc</kbd>
        </div>
        <div className="adm-palette-list" ref={listRef}>
          {items.length === 0 && <p className="adm-empty">Hech narsa topilmadi</p>}
          {items.map((item, i) => {
            const Icon = item.icon || Search
            const header = item.group !== lastGroup ? item.group : null
            lastGroup = item.group
            return (
              <div key={item.id}>
                {header && <div className="adm-palette-group">{header}</div>}
                <button
                  className="adm-palette-item"
                  data-active={i === active}
                  onClick={() => choose(item)}
                  onMouseMove={() => setActive(i)}
                  type="button"
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                  {item.hint && <small>{item.hint}</small>}
                  {i === active && <CornerDownLeft className="adm-palette-enter" size={13} />}
                </button>
              </div>
            )
          })}
        </div>
        <div className="adm-palette-foot">
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> tanlash
          </span>
          <span>
            <kbd>Enter</kbd> ochish
          </span>
          <span>
            <kbd>Ctrl</kbd>+<kbd>K</kbd> istalgan joyda
          </span>
        </div>
      </div>
    </div>
  )
}
