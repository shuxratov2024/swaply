import Link from 'next/link'
import { ArrowLeft, SearchX } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="error-page-shell">
      <div className="error-page-card surface-card">
        <div className="error-icon-badge">
          <SearchX size={24} />
        </div>
        <h1>404 — Sahifa topilmadi</h1>
        <p>
          Siz izlayotgan sahifa o‘chirilgan, ko‘chirilgan yoki manzili noto‘g‘ri kiritilgan bo‘lishi mumkin.
        </p>
        <div className="error-page-actions">
          <Link className="button button-primary" href="/">
            <ArrowLeft size={14} /> Bosh sahifaga qaytish
          </Link>
        </div>
      </div>
    </div>
  )
}
