import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Chat va Yordamchi',
  description: 'Swaply jamoa va shaxsiy xabarlashuv markazi',
  robots: {
    index: false,
    follow: false,
  },
}

export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return children
}
