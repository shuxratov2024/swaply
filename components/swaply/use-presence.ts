'use client'

import { useEffect, useState } from 'react'

/**
 * Popup/dropdown yopilganda darhol yo'qolib qolmasin: `open` false bo'lgach,
 * element `duration` ms davomida `closing` holatida qoladi (chiqish animatsiyasi uchun),
 * keyin DOM'dan olib tashlanadi.
 */
export function usePresence(open: boolean, duration = 160) {
  const [mounted, setMounted] = useState(open)

  useEffect(() => {
    if (open) {
      setMounted(true)
      return
    }
    if (!mounted) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduceMotion) {
      setMounted(false)
      return
    }
    const timer = window.setTimeout(() => setMounted(false), duration)
    return () => window.clearTimeout(timer)
  }, [open, mounted, duration])

  return { mounted: open || mounted, closing: !open && mounted }
}
