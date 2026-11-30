import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Swaply — Skill Barter Platformasi',
    short_name: 'Swaply',
    description: 'Ko‘nikma va bilimlarni pulsiz almashish platformasi',
    start_url: '/',
    display: 'standalone',
    background_color: '#162C1F',
    theme_color: '#1F3D2B',
    lang: 'uz',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/apple-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  }
}
