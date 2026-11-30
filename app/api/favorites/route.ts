import { NextRequest, NextResponse } from 'next/server'
import { authenticateRequest, applyRateLimit, parseJsonBody } from '@/lib/api-helpers'
import { syncUserFavorites, toggleUserFavorite } from '@/lib/db'

export async function GET(request: NextRequest) {
  const rl = applyRateLimit(request, { key: 'favorites:get', maxNormal: 60, maxBot: 10, windowMs: 60_000 })
  if (rl) return rl

  const auth = await authenticateRequest(request, 'Sevimlilarni ko‘rish uchun tizimga kiring')
  if (auth.error) return auth.error

  return NextResponse.json({ favorites: auth.user.favoriteOfferIds || [] })
}

export async function POST(request: NextRequest) {
  const rl = applyRateLimit(request, { key: 'favorites:post', maxNormal: 40, maxBot: 5, windowMs: 60_000 })
  if (rl) return rl

  const auth = await authenticateRequest(request, 'Sevimlilarga saqlash uchun tizimga kiring')
  if (auth.error) return auth.error

  const parsed = await parseJsonBody<{ offerId?: unknown }>(request)
  if (parsed.error) return parsed.error

  if (typeof parsed.data.offerId !== 'string' || !parsed.data.offerId.trim()) {
    return NextResponse.json({ error: 'offerId majburiy' }, { status: 400 })
  }

  const result = toggleUserFavorite(auth.user.id, parsed.data.offerId.trim())
  return NextResponse.json(result)
}

export async function PUT(request: NextRequest) {
  const rl = applyRateLimit(request, { key: 'favorites:sync', maxNormal: 20, maxBot: 3, windowMs: 60_000 })
  if (rl) return rl

  const auth = await authenticateRequest(request, 'Sevimlilarni sinxronlash uchun tizimga kiring')
  if (auth.error) return auth.error

  const parsed = await parseJsonBody<{ offerIds?: unknown }>(request)
  if (parsed.error) return parsed.error

  const offerIds = Array.isArray(parsed.data.offerIds)
    ? parsed.data.offerIds.filter((id): id is string => typeof id === 'string')
    : []

  const favorites = syncUserFavorites(auth.user.id, offerIds)
  return NextResponse.json({ success: true, favorites })
}
