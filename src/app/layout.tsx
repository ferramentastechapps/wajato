import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'WaJato — Envio em Massa WhatsApp',
  description:
    'Sistema profissional para disparos em massa via WhatsApp para grupos de promoções.',
  applicationName: 'WaJato',
  // Instalação na tela inicial (o manifesto vem de src/app/manifest.ts)
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'WaJato',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      {
        url: '/icons/apple-touch-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#101114',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
