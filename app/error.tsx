'use client'

import Link from 'next/link'
import { AlertTriangle, ArrowLeft, RefreshCw } from 'lucide-react'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="error-page-shell">
      <div className="error-page-card surface-card">
        <div className="error-icon-badge">
          <AlertTriangle size={24} />
        </div>
        <h1>Kutilmagan texnik xatolik</h1>
        <p>
          Sahifani yuklashda muammo yuz berdi. Iltimos, qayta urinib ko‘ring yoki bosh sahifaga qayting.
        </p>
        {error?.digest && (
          <code className="error-digest">Xato kodi: {error.digest}</code>
        )}
        <div className="error-page-actions">
          <button className="button button-primary" onClick={() => reset()} type="button">
            <RefreshCw size={14} /> Qayta urinish
          </button>
          <Link className="button button-cream" href="/">
            <ArrowLeft size={14} /> Bosh sahifa
          </Link>
        </div>
      </div>
    </div>
  )
}
