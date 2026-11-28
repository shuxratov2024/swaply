import { SwaplyApp } from '@/components/swaply/swaply-app'
import {
  getAllOffers,
  getAllPublicUsers,
  getPlatformPublicStats,
  sanitizeOfferForViewer,
} from '@/lib/db'

export const dynamic = 'force-dynamic'

export default function Page() {
  const initialOffers = getAllOffers().map((offer) => sanitizeOfferForViewer(offer, null))
  const initialMembers = getAllPublicUsers()
  const initialStats = getPlatformPublicStats()

  return (
    <SwaplyApp
      initialMembers={initialMembers}
      initialOffers={initialOffers}
      initialStats={initialStats}
    />
  )
}
