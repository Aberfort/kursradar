import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'КурсРадар — Обмінники та курс валют України',
    short_name: 'КурсРадар',
    description:
      'Найближчі легальні обмінники валют на карті України з актуальними роздрібними та оптовими курсами.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F6F5F0',
    theme_color: '#0E1A16',
    lang: 'uk',
    categories: ['finance', 'utilities'],
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
    shortcuts: [
      {
        name: 'Курс долара у Києві',
        short_name: 'Київ USD',
        url: '/kyiv/usd',
      },
      {
        name: 'Конвертер валют',
        short_name: 'Конвертер',
        url: '/converter',
      },
      {
        name: 'Усі міста України',
        short_name: 'Міста',
        url: '/cities',
      },
    ],
  };
}
