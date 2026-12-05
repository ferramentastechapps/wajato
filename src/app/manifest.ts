import type { MetadataRoute } from 'next';

/**
 * Manifesto do PWA — permite instalar o painel na tela inicial do celular.
 * Os ícones são gerados sob demanda pela rota /icons/[file] (ver
 * src/app/icons/[file]/route.ts), a partir da arte da marca em SVG.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'WaJato — WhatsApp em Massa',
    short_name: 'WaJato',
    description:
      'Painel WaJato: conversas, disparos e automação de WhatsApp.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#101114',
    theme_color: '#101114',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
