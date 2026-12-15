import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'КурсРадар — Обмінники та курс валют України',
    short_name: 'КурсРадар',
    description:
      'Найближчі легальні обмінники валют на карті України з актуальними роздрібними та оптовими курсами.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F6F5F0',
    theme_color: '#0E1A16',
    lang: 'uk',
  };
}
