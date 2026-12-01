import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'BordoLive — Radar da Escala',
    short_name: 'BordoLive',
    description:
      'Acompanhe em tempo real os voos, pernoites e folgas de tripulantes com privacidade.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0f172a',
    theme_color: '#0284c7',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
