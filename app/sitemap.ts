import type { MetadataRoute } from 'next'
import { ensureDbReady, getAllOffers, getAllPublicUsers } from '@/lib/db'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await ensureDbReady()
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://swaply.uz').replace(/\/$/, '')
  const now = new Date()

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.4 },
  ]

  const offerRoutes: MetadataRoute.Sitemap = getAllOffers()
    .slice(0, 500)
    .map((offer) => ({
      url: `${baseUrl}/offers/${encodeURIComponent(offer.id)}`,
      lastModified: offer.updatedAt ? new Date(offer.updatedAt) : new Date(offer.createdAt),
      changeFrequency: 'weekly',
      priority: 0.8,
    }))

  const userRoutes: MetadataRoute.Sitemap = getAllPublicUsers()
    .slice(0, 500)
    .map((user) => ({
      url: `${baseUrl}/profile/${encodeURIComponent(user.username)}`,
      lastModified: new Date(user.createdAt),
      changeFrequency: 'weekly',
      priority: 0.7,
    }))

  return [...staticRoutes, ...offerRoutes, ...userRoutes]
}
