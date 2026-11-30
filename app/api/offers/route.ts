import { NextRequest, NextResponse } from 'next/server'
import {
  ensureDbReady,
  getOffersPaginated,
  createOffer,
  updateOffer,
  deleteOffer,
  findUserById,
  sanitizeOfferForViewer,
  getPlatformPublicStats,
} from '@/lib/db'
import { verifyToken } from '@/lib/auth'
import {
  applyRateLimit,
  authenticateRequest,
  extractRequestToken,
  isStaffUser,
  parseJsonBody,
} from '@/lib/api-helpers'

const VALID_LANGUAGES = new Set(['UZ', 'RU', 'EN'])
const VALID_GENDERS = new Set(['male', 'female', 'other'])
const VALID_SORTS = new Set(['newest', 'rating', 'verified'])

export async function GET(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'offers:get', maxNormal: 100, maxBot: 15, windowMs: 60_000 })
    if (rl) return rl

    await ensureDbReady()

    const { searchParams } = new URL(request.url)
    const category = searchParams.get('category') || undefined
    const search = searchParams.get('search')?.trim() || undefined
    const userIdParam = searchParams.get('userId')
    const gender = searchParams.get('gender') || undefined
    const location = searchParams.get('location') || undefined
    const sortParam = searchParams.get('sort') || 'newest'
    const onlyMine = searchParams.get('onlyMine') === '1'
    const onlyFavorites = searchParams.get('favorites') === '1'

    const pageParam = searchParams.get('page')
    const limitParam = searchParams.get('limit')
    const page = pageParam ? Math.max(1, parseInt(pageParam, 10) || 1) : 1
    const limit = limitParam ? Math.max(1, Math.min(50, parseInt(limitParam, 10) || 9)) : pageParam ? 9 : 50

    let viewerUser = null
    const token = extractRequestToken(request)
    if (token) {
      const payload = verifyToken(token)
      if (payload) {
        const found = findUserById(payload.userId)
        if (found && !found.banned) viewerUser = found
      }
    }

    const parsedUserId = userIdParam ? parseInt(userIdParam, 10) : NaN
    const filterUserId = onlyMine && viewerUser
      ? viewerUser.id
      : !isNaN(parsedUserId)
        ? parsedUserId
        : undefined

    const sort = (VALID_SORTS.has(sortParam) ? sortParam : 'newest') as 'newest' | 'rating' | 'verified'

    const result = getOffersPaginated({
      page,
      limit,
      category,
      gender,
      location,
      search,
      userId: filterUserId,
      viewerUserId: viewerUser?.id,
      favoriteOfferIds: onlyFavorites && viewerUser ? viewerUser.favoriteOfferIds || [] : undefined,
      sort,
    })

    const isPublicRequest = !viewerUser && !onlyMine && !onlyFavorites
    return NextResponse.json(
      {
        offers: result.offers.map((offer) => sanitizeOfferForViewer(offer, viewerUser)),
        pagination: result.pagination,
        stats: getPlatformPublicStats(),
      },
      {
        headers: {
          'Cache-Control': isPublicRequest
            ? 'public, s-maxage=15, stale-while-revalidate=30'
            : 'private, no-store',
        },
      }
    )
  } catch (error) {
    console.error('Offers GET error:', error)
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'offers:post', maxNormal: 12, maxBot: 2, windowMs: 60_000 })
    if (rl) return rl

    const auth = await authenticateRequest(
      request,
      'Taklif qo‘shishingiz uchun ro‘yxatdan o‘ting yoki o‘z hisobingizga kiring'
    )
    if (auth.error) return auth.error

    const parsed = await parseJsonBody<{
      canTeach?: unknown
      wantsToLearn?: unknown
      category?: unknown
      description?: unknown
      location?: unknown
      gender?: unknown
      phone?: unknown
      telegram?: unknown
      whatsapp?: unknown
      language?: unknown
    }>(request)
    if (parsed.error) return parsed.error

    const {
      canTeach,
      wantsToLearn,
      category,
      description,
      location,
      gender,
      phone,
      telegram,
      whatsapp,
      language = 'UZ',
    } = parsed.data

    if (
      typeof canTeach !== 'string' || !canTeach.trim() ||
      typeof wantsToLearn !== 'string' || !wantsToLearn.trim() ||
      typeof category !== 'string' || !category.trim() ||
      typeof description !== 'string' || !description.trim()
    ) {
      return NextResponse.json(
        { error: 'Barcha asosiy maydonlarni to‘ldiring' },
        { status: 400 }
      )
    }

    if (canTeach.trim().length > 100 || wantsToLearn.trim().length > 100 || description.trim().length > 1000) {
      return NextResponse.json(
        { error: 'Matn uzunligi ruxsat etilgan chegaradan oshib ketdi' },
        { status: 400 }
      )
    }

    const cleanPhone = typeof phone === 'string' ? phone.trim().slice(0, 40) : ''
    const cleanTelegram = typeof telegram === 'string' ? telegram.trim().slice(0, 60) : ''
    const cleanWhatsapp = typeof whatsapp === 'string' ? whatsapp.trim().slice(0, 40) : ''

    if (!cleanPhone && !cleanTelegram && !cleanWhatsapp) {
      return NextResponse.json(
        { error: 'Kamida bitta aloqa vositasini (telefon, Telegram yoki WhatsApp) kiriting' },
        { status: 400 }
      )
    }

    let primaryContact = cleanTelegram || cleanPhone || cleanWhatsapp
    if (cleanTelegram && !cleanTelegram.startsWith('@') && !cleanTelegram.startsWith('http')) {
      primaryContact = `@${cleanTelegram}`
    }

    const validLanguage = typeof language === 'string' && VALID_LANGUAGES.has(language)
      ? (language as 'UZ' | 'RU' | 'EN')
      : 'UZ'

    const validGender = typeof gender === 'string' && VALID_GENDERS.has(gender)
      ? (gender as 'male' | 'female' | 'other')
      : auth.user.gender || 'other'

    const newOffer = createOffer({
      userId: auth.user.id,
      name: auth.user.name,
      username: auth.user.username,
      avatar: auth.user.avatar || '',
      language: validLanguage,
      rating: '5.0',
      verified: Boolean(auth.user.verified || isStaffUser(auth.user)),
      canTeach: canTeach.trim(),
      wantsToLearn: wantsToLearn.trim(),
      category: category.trim().slice(0, 60),
      description: description.trim(),
      location: typeof location === 'string' && location.trim() ? location.trim().slice(0, 80) : 'Toshkent',
      gender: validGender,
      contact: primaryContact,
      phone: cleanPhone || undefined,
      telegram: cleanTelegram || undefined,
      whatsapp: cleanWhatsapp || undefined,
    })

    return NextResponse.json({ offer: newOffer }, { status: 201 })
  } catch (error) {
    console.error('Offers POST error:', error)
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'offers:patch', maxNormal: 25, maxBot: 4, windowMs: 60_000 })
    if (rl) return rl

    const auth = await authenticateRequest(request, 'Taklifni tahrirlash uchun tizimga kiring')
    if (auth.error) return auth.error

    const parsed = await parseJsonBody<{
      id?: unknown
      canTeach?: unknown
      wantsToLearn?: unknown
      category?: unknown
      description?: unknown
      location?: unknown
      gender?: unknown
      phone?: unknown
      telegram?: unknown
      whatsapp?: unknown
      language?: unknown
      paused?: unknown
    }>(request)
    if (parsed.error) return parsed.error

    const { id, canTeach, wantsToLearn, category, description, location, gender, phone, telegram, whatsapp, language, paused } = parsed.data
    if (typeof id !== 'string' || !id.trim()) {
      return NextResponse.json({ error: 'Taklif ID si kerak' }, { status: 400 })
    }

    const updates: Parameters<typeof updateOffer>[2] = {}
    if (typeof canTeach === 'string') {
      if (!canTeach.trim() || canTeach.trim().length > 100) {
        return NextResponse.json({ error: 'O‘rgatadigan ko‘nikma 1-100 belgi bo‘lishi kerak' }, { status: 400 })
      }
      updates.canTeach = canTeach
    }
    if (typeof wantsToLearn === 'string') {
      if (!wantsToLearn.trim() || wantsToLearn.trim().length > 100) {
        return NextResponse.json({ error: 'O‘rganmoqchi bo‘lgan ko‘nikma 1-100 belgi bo‘lishi kerak' }, { status: 400 })
      }
      updates.wantsToLearn = wantsToLearn
    }
    if (typeof category === 'string' && category.trim()) updates.category = category.slice(0, 60)
    if (typeof description === 'string') {
      if (!description.trim() || description.trim().length > 1000) {
        return NextResponse.json({ error: 'Tavsif 1-1000 belgi bo‘lishi kerak' }, { status: 400 })
      }
      updates.description = description
    }
    if (typeof location === 'string') updates.location = location.slice(0, 80)
    if (typeof gender === 'string' && VALID_GENDERS.has(gender)) {
      updates.gender = gender as 'male' | 'female' | 'other'
    }
    if (typeof language === 'string' && VALID_LANGUAGES.has(language)) {
      updates.language = language as 'UZ' | 'RU' | 'EN'
    }
    if (typeof phone === 'string') updates.phone = phone.trim().slice(0, 40)
    if (typeof telegram === 'string') updates.telegram = telegram.trim().slice(0, 60)
    if (typeof whatsapp === 'string') updates.whatsapp = whatsapp.trim().slice(0, 40)
    if (typeof paused === 'boolean') updates.paused = paused

    if (updates.telegram !== undefined || updates.phone !== undefined || updates.whatsapp !== undefined) {
      const tg = updates.telegram || ''
      const ph = updates.phone || ''
      const wa = updates.whatsapp || ''
      const primary = tg || ph || wa
      if (primary) {
        updates.contact = tg && !tg.startsWith('@') && !tg.startsWith('http') ? `@${tg}` : primary
      }
    }

    const result = updateOffer(id.trim(), auth.user.id, updates, isStaffUser(auth.user))
    if (!result.success || !result.offer) {
      return NextResponse.json({ error: result.error || 'Yangilab bo‘lmadi' }, { status: 403 })
    }

    return NextResponse.json({ success: true, offer: result.offer })
  } catch (error) {
    console.error('Offers PATCH error:', error)
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const rl = applyRateLimit(request, { key: 'offers:delete', maxNormal: 20, maxBot: 3, windowMs: 60_000 })
    if (rl) return rl

    const auth = await authenticateRequest(
      request,
      'Taklifni o‘chirish uchun tizimga kirishingiz kerak'
    )
    if (auth.error) return auth.error

    const { searchParams } = new URL(request.url)
    const offerId = searchParams.get('id')

    if (!offerId) {
      return NextResponse.json(
        { error: 'Taklif ID raqami kiritilmadi' },
        { status: 400 }
      )
    }

    const deleted = deleteOffer(offerId, auth.user.id, isStaffUser(auth.user))
    if (!deleted) {
      return NextResponse.json(
        { error: 'Taklif topilmadi yoki uni o‘chirish huquqingiz yo‘q' },
        { status: 403 }
      )
    }

    return NextResponse.json({ success: true, message: 'Taklif muvaffaqiyatli o‘chirildi' })
  } catch (error) {
    console.error('Offers DELETE error:', error)
    return NextResponse.json({ error: 'Serverda xatolik yuz berdi' }, { status: 500 })
  }
}
