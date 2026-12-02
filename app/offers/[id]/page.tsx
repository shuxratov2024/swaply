import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, BadgeCheck, MapPin, Star, UnlockKeyhole } from 'lucide-react'
import { ensureDbReady, getOfferById } from '@/lib/db'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  await ensureDbReady()
  const { id } = await params
  const cleanId = decodeURIComponent(id)
  const offer = getOfferById(cleanId)
  if (!offer) {
    return { title: 'Taklif topilmadi' }
  }
  const title = `${offer.canTeach} ↔ ${offer.wantsToLearn} — ${offer.name}`
  return {
    title,
    description: offer.description,
    alternates: {
      canonical: `/offers/${encodeURIComponent(offer.id)}`,
    },
    openGraph: {
      title,
      description: offer.description,
      type: 'article',
      images: offer.avatar ? [offer.avatar] : ['/icon-512x512.png'],
    },
    twitter: {
      card: 'summary',
      title,
      description: offer.description,
    },
  }
}

export default async function OfferDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await ensureDbReady()
  const { id } = await params
  const offer = getOfferById(decodeURIComponent(id))
  if (!offer) notFound()

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://swaply.uz').replace(/\/$/, '')
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: `${offer.canTeach} ↔ ${offer.wantsToLearn}`,
    description: offer.description,
    category: offer.category,
    areaServed: offer.location || 'Toshkent',
    provider: {
      '@type': 'Person',
      name: offer.name,
      url: offer.username ? `${siteUrl}/profile/${encodeURIComponent(offer.username)}` : siteUrl,
    },
  }

  return (
    <div className="detail-page-shell">
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        type="application/ld+json"
      />
      <div className="detail-card surface-card">
        <Link className="legal-back-link" href="/">
          <ArrowLeft size={14} /> Barcha takliflarga qaytish
        </Link>

        <div className="detail-author-row">
          <img
            alt={offer.name}
            className="detail-avatar"
            src={offer.avatar || '/placeholder-user.jpg'}
          />
          <div>
            <div className="detail-name-line">
              <h1>{offer.name}</h1>
              {offer.verified && <BadgeCheck className="verified-icon" size={18} />}
            </div>
            <div className="detail-sub-row">
              {offer.username && (
                <Link href={`/profile/${encodeURIComponent(offer.username)}`}>@{offer.username}</Link>
              )}
              <span><MapPin size={12} /> {offer.location || 'Toshkent'}</span>
              <span><Star fill="currentColor" size={12} /> {offer.rating}</span>
            </div>
          </div>
        </div>

        <div className="detail-skills-grid">
          <div className="detail-skill-box">
            <span className="skill-label">
              <ArrowUpRight size={13} /> O‘rgatadi
            </span>
            <strong>{offer.canTeach}</strong>
          </div>
          <div className="detail-skill-box">
            <span className="skill-label">
              <ArrowDownLeft size={13} /> O‘rganmoqchi
            </span>
            <strong>{offer.wantsToLearn}</strong>
          </div>
        </div>

        <p className="detail-description">{offer.description}</p>

        <div className="detail-footer">
          <span className="offer-category">{offer.category}</span>
          <Link className="button button-primary" href={`/?offer=${encodeURIComponent(offer.id)}`}>
            <UnlockKeyhole size={14} /> Bog‘lanish va almashuv taklif qilish
          </Link>
        </div>
      </div>
    </div>
  )
}
