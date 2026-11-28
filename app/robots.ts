import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://swaply.uz'
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/offers/', '/profile/', '/terms', '/privacy'],
        disallow: ['/admin', '/api/', '/chat'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
