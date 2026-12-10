'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function ModalFrame({
  title,
  description,
  onClose,
  children,
  size = 'normal',
}: {
  title: string
  description?: string
  onClose: () => void
  children: ReactNode
  size?: 'normal' | 'wide' | 'narrow'
}) {
  const dialogRef = useRef<HTMLElement>(null)
  const onCloseRef = useRef(onClose)
  const closeTimerRef = useRef<number | null>(null)
  const [closing, setClosing] = useState(false)

  // Ota komponent har renderda yangi onClose funksiyasini beradi. Uni ref'da saqlaymiz,
  // aks holda quyidagi effekt har renderda qayta ishlab, fokusni birinchi maydonga
  // sakratib yuborardi (yozish paytida kursor yo'qolardi).
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  const requestClose = useCallback(() => {
    if (closeTimerRef.current !== null) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) {
      onCloseRef.current()
      return
    }
    setClosing(true)
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null
      onCloseRef.current()
    }, 170)
  }, [])

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const initialFocus = dialogRef.current?.querySelector<HTMLElement>('[data-initial-focus]') ?? dialogRef.current?.querySelector<HTMLElement>('input, textarea, select, button')
    initialFocus?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        requestClose()
        return
      }
      if (event.key !== 'Tab') return
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])')
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
      window.removeEventListener('keydown', onKeyDown)
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current)
        closeTimerRef.current = null
      }
    }
  }, [requestClose])

  return (
    <div
      className={`modal-backdrop ${closing ? 'modal-closing' : ''}`}
      onMouseDown={(event) => event.target === event.currentTarget && requestClose()}
    >
      <section
        aria-modal="true"
        aria-labelledby="modal-title"
        aria-describedby={description ? 'modal-description' : undefined}
        className={`modal-panel ${size === 'wide' ? 'modal-panel-wide' : size === 'narrow' ? 'modal-panel-narrow' : ''}`}
        ref={dialogRef}
        role="dialog"
      >
        <div className="modal-heading">
          <div>
            <h2 id="modal-title">{title}</h2>
            {description && <p id="modal-description">{description}</p>}
          </div>
          <button aria-label="Oynani yopish" className="icon-button" onClick={requestClose} type="button">
            <X aria-hidden="true" size={18} />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
