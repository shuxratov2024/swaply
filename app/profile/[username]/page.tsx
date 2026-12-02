import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, BadgeCheck, MapPin, Star, Tag } from 'lucide-react'
import { ensureDbReady, getAllOffers, getPublicUserByUsername, getReviewsForUser } from '@/lib/db'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>
}): Promise<Metadata> {
  await ensureDbReady()
  const { username } = await params
  const member = getPublicUserByUsername(decodeURIComponent(username))
  if (!member) {
    return { title: 'Foydalanuvchi topilmadi' }
  }
  const title = `${member.name} (@${member.username})`
  const description = member.bio || `${member.name} ning Swaply profili va ko‘nikmalari.`
  return {
    title,
    description,
    alternates: {
      canonical: `/profile/${encodeURIComponent(member.username)}`,
    },
    openGraph: {
      title,
      description,
      type: 'profile',
      images: member.avatar ? [member.avatar] : ['/placeholder-user.jpg'],
    },
    twitter: {
      card: 'summary',
      title,
      description,
    },
  }
}

export default async function PublicUserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>
}) {
  await ensureDbReady()
  const { username } = await params
  const member = getPublicUserByUsername(decodeURIComponent(username))
  if (!member) notFound()

  const userOffers = getAllOffers().filter(
    (o) => o.userId === member.id || o.username?.toLowerCase() === member.username.toLowerCase()
  )
  const reviewSummary = getReviewsForUser({ userId: member.id, username: member.username })

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://swaply.uz').replace(/\/$/, '')
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: member.name,
    alternateName: `@${member.username}`,
    description: member.bio || undefined,
    url: `${siteUrl}/profile/${encodeURIComponent(member.username)}`,
    homeLocation: member.location || 'Toshkent',
  }

  return (
    <div className="detail-page-shell">
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        type="application/ld+json"
      />
      <div className="detail-card surface-card">
        <Link className="legal-back-link" href="/">
          <ArrowLeft size={14} /> Bosh sahifaga qaytish
        </Link>

        <div className="detail-author-row">
          <img
            alt={member.name}
            className="detail-avatar"
            src={member.avatar || '/placeholder-user.jpg'}
          />
          <div>
            <div className="detail-name-line">
              <h1>{member.name}</h1>
              {member.verified && <BadgeCheck className="verified-icon" size={18} />}
            </div>
            <div className="detail-sub-row">
              <span>@{member.username}</span>
              <span><MapPin size={12} /> {member.location || 'Toshkent'}</span>
              <span>
                <Star fill="currentColor" size={12} /> {reviewSummary.averageRating} ({reviewSummary.totalCount} sharh)
              </span>
              <span><Tag size={12} /> {userOffers.length} ta taklif</span>
            </div>
          </div>
        </div>

        <p className="detail-description">
          {member.bio || 'Foydalanuvchi hali bio yozmagan.'}
        </p>

        <h2 className="detail-section-title">Faol takliflar</h2>
        {userOffers.length === 0 ? (
          <p className="detail-empty">Hozircha faol takliflar yo‘q.</p>
        ) : (
          <div className="detail-offers-list">
            {userOffers.map((offer) => (
              <Link className="detail-offer-item" href={`/offers/${encodeURIComponent(offer.id)}`} key={offer.id}>
                <div>
                  <strong>
                    <ArrowUpRight size={13} /> {offer.canTeach}
                  </strong>
                  <span>
                    <ArrowDownLeft size={13} /> {offer.wantsToLearn}
                  </span>
                </div>
                <span className="offer-category">{offer.category}</span>
              </Link>
            ))}
          </div>
        )}

        <div className="detail-footer" style={{ marginTop: 20 }}>
          <Link className="button button-primary" href={`/?user=${encodeURIComponent(member.username)}`}>
            Platformada ochish
          </Link>
        </div>
      </div>
    </div>
  )
}
