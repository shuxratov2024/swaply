export function getAdminToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('swaply_token')
}

export async function adminGet<T>(params: Record<string, string | number | undefined>): Promise<T> {
  const token = getAdminToken()
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v))
  }
  const res = await fetch(`/api/admin?${qs.toString()}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    cache: 'no-store',
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as { error?: string }).error || 'Ma’lumotni yuklab bo‘lmadi')
  return data as T
}

/** Excel to'g'ri o'qishi uchun BOM bilan CSV yuklab beradi. */
export function downloadCsv(filename: string, header: string[], rows: Array<Array<string | number | undefined | null>>) {
  const escape = (v: string | number | undefined | null) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = [header, ...rows].map((r) => r.map(escape).join(',')).join('\r\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function formatUzs(value: number): string {
  return `${Math.round(value || 0).toLocaleString('ru-RU')} so‘m`
}

export function formatCompact(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')} mln`
  if (Math.abs(value) >= 10_000) return `${Math.round(value / 1000)} ming`
  return value.toLocaleString('ru-RU')
}

export function formatDateTime(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('ru-RU', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatDate(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function timeAgo(iso?: string): string {
  if (!iso) return 'hech qachon'
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return '—'
  const diff = Math.max(0, Date.now() - t)
  const min = Math.floor(diff / 60_000)
  if (min < 1) return 'hozirgina'
  if (min < 60) return `${min} daqiqa oldin`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} soat oldin`
  const d = Math.floor(h / 24)
  if (d < 30) return `${d} kun oldin`
  const m = Math.floor(d / 30)
  if (m < 12) return `${m} oy oldin`
  return `${Math.floor(m / 12)} yil oldin`
}

export function pctChange(current: number, previous: number): number | null {
  if (!previous) return current > 0 ? 100 : null
  return Math.round(((current - previous) / previous) * 100)
}

export const SWAP_STATUS_LABELS: Record<string, string> = {
  pending: 'Kutilmoqda',
  accepted: 'Qabul qilingan',
  completed: 'Yakunlangan',
  declined: 'Rad etilgan',
  cancelled: 'Bekor qilingan',
}

export const TX_STATUS_LABELS: Record<string, string> = {
  pending: 'Kutilmoqda',
  completed: 'Tasdiqlangan',
  rejected: 'Rad etilgan',
}

export const TX_TYPE_LABELS: Record<string, string> = {
  topup: 'To‘ldirish',
  spend: 'Sarf',
  daily_bonus: 'Kunlik bonus',
  admin_adjust: 'Admin tuzatishi',
}

export const PROVIDER_LABELS: Record<string, string> = {
  email: 'Email',
  google: 'Google',
  telegram: 'Telegram',
  payme: 'Payme',
  click: 'Click',
  uzum: 'Uzum',
}
