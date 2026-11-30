import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { SocketProvider } from '@/components/swaply/socket-context'
import './globals.css'

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://swaply.uz').replace(/\/$/, '')

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Swaply — Ko‘nikmalarni pulsiz almashtiring',
    template: '%s | Swaply',
  },
  description:
    'Swaply — O‘zbekistondagi ko‘nikma va bilim almashish platformasi. Pul emas, faqat vaqt va tajriba barter qilinadi.',
  applicationName: 'Swaply',
  authors: [{ name: 'Swaply Team' }],
  creator: 'Swaply',
  publisher: 'Swaply',
  keywords: [
    'Swaply',
    'skill barter',
    'ko‘nikma almashish',
    'bilim almashish',
    'o‘qitish',
    'Uzbekistan',
    'Toshkent',
    'mentorlik',
    'bepul ta‘lim',
  ],
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
      'max-video-preview': -1,
    },
  },
  openGraph: {
    title: 'Swaply — Ko‘nikmalarni pulsiz almashtiring',
    description:
      'Bilimingizni boshqalarning tajribasiga almashtiring. Pul emas — faqat vaqt va mahorat barter qilinadi.',
    url: siteUrl,
    siteName: 'Swaply',
    type: 'website',
    locale: 'uz_UZ',
    images: [
      {
        url: '/icon-dark-32x32.png',
        width: 512,
        height: 512,
        alt: 'Swaply Platform',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Swaply — Ko‘nikmalarni pulsiz almashtiring',
    description: 'Pul emas, faqat vaqt va mahorat barter qilinadi.',
    images: ['/icon-dark-32x32.png'],
  },
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  colorScheme: 'dark',
  themeColor: '#1F3D2B',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <SocketProvider>{children}</SocketProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
