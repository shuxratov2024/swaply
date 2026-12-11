import { SwaplyApp } from '@/components/swaply/swaply-app'
import {
  ensureDbReady,
  getAllPublicUsers,
  getOffersPaginated,
  getPlatformPublicStats,
  getPlatformSettings,
  sanitizeOfferForViewer,
} from '@/lib/db'

export const dynamic = 'force-dynamic'

export default async function Page() {
  await ensureDbReady()
  const paginated = getOffersPaginated({ page: 1, limit: 9, sort: 'newest' })
  const initialOffers = paginated.offers.map((offer) => sanitizeOfferForViewer(offer, null))
  const initialMembers = getAllPublicUsers()
  const initialStats = getPlatformPublicStats()
  const settings = getPlatformSettings()

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://swaply.uz').replace(/\/$/, '')
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Swaply',
    url: siteUrl,
    description:
      'Swaply — ko‘nikma va bilimlarni pulsiz, vaqt va mahorat asosida barter qilish platformasi.',
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteUrl}/?search={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        type="application/ld+json"
      />
      <SwaplyApp
        announcement={
          settings.maintenanceMode
            ? '🛠 Platformada texnik ishlar olib borilmoqda. Ko‘rish mumkin, lekin yangi amallar vaqtincha to‘xtatilgan.'
            : settings.announcementEnabled
              ? settings.announcementText
              : undefined
        }
        initialMembers={initialMembers}
        initialOffers={initialOffers}
        initialPagination={paginated.pagination}
        initialStats={initialStats}
      />
    </>
  )
}
