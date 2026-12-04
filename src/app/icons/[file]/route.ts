import { NextResponse } from 'next/server';

/**
 * Ícones do PWA gerados sob demanda a partir da arte da marca (SVG abaixo),
 * convertidos para PNG com o sharp. Motivo: o repositório não guarda os PNGs
 * binários; gerar na rota mantém um único arquivo-fonte (o SVG) e os ícones
 * sempre no tamanho certo. O resultado fica em cache em memória e o navegador
 * recebe Cache-Control longo.
 *
 * Arquivos servidos:
 *   /icons/icon-192.png          (manifesto)
 *   /icons/icon-512.png          (manifesto)
 *   /icons/icon-maskable-512.png (manifesto, purpose=maskable)
 *   /icons/apple-touch-icon.png  (iOS)
 */

export const runtime = 'nodejs';

type IconKind = 'round' | 'full' | 'maskable';

const FILES: Record<string, { size: number; kind: IconKind }> = {
  'icon-192.png': { size: 192, kind: 'round' },
  'icon-512.png': { size: 512, kind: 'round' },
  'icon-maskable-512.png': { size: 512, kind: 'maskable' },
  'apple-touch-icon.png': { size: 180, kind: 'full' },
};

function bubble(scale: number): string {
  return `
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <rect x="106" y="106" width="300" height="216" rx="52" fill="#ffffff"/>
    <path d="M168 322 L168 414 L262 322 Z" fill="#ffffff"/>
    <circle cx="186" cy="214" r="25" fill="#2563eb"/>
    <circle cx="256" cy="214" r="25" fill="#2563eb"/>
    <circle cx="326" cy="214" r="25" fill="#2563eb"/>
  </g>`;
}

function svgFor(kind: IconKind): string {
  const bg =
    kind === 'round'
      ? `<rect width="512" height="512" rx="96" fill="url(#g)"/>`
      : `<rect width="512" height="512" fill="url(#g)"/>`;
  const art = bubble(kind === 'maskable' ? 0.76 : 1);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#3b82f6"/>
      <stop offset="1" stop-color="#0284c7"/>
    </linearGradient>
  </defs>
  ${bg}
  ${art}
</svg>`;
}

const cache = new Map<string, Buffer>();

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> }
) {
  const { file } = await params;
  const spec = FILES[file];
  if (!spec) {
    return new NextResponse('Not found', { status: 404 });
  }

  const svg = svgFor(spec.kind);
  try {
    let buf = cache.get(file);
    if (!buf) {
      const sharp = (await import('sharp')).default;
      buf = await sharp(Buffer.from(svg))
        .resize(spec.size, spec.size)
        .png()
        .toBuffer();
      cache.set(file, buf);
    }
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    // Sem sharp disponível: devolve o próprio SVG (navegadores modernos
    // exibem o ícone mesmo assim) em vez de quebrar a instalação do PWA.
    return new NextResponse(svg, {
      headers: {
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'public, max-age=86400',
      },
    });
  }
}
