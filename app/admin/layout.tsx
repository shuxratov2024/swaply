import type { Metadata } from 'next'
import './admin-console.css'

export const metadata: Metadata = {
  title: 'Admin Console',
  description: 'Swaply boshqaruv va moderatsiya markazi',
  robots: {
    index: false,
    follow: false,
  },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children
}
