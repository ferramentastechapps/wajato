import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { logger } from '@/lib/logger';

const ALLOWED_UPLOAD_TYPES = new Set([
  'image/webp',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/svg+xml',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
  'audio/mp4',
  'audio/aac',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/3gpp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const ALLOWED_EXT_REGEX =
  /\.(webp|jpg|jpeg|png|gif|mp3|ogg|wav|m4a|aac|mp4|mov|webm|pdf|doc|docx|txt|xls|xlsx)$/i;

function resolveUploadExtension(file: File): string {
  const ext = path.extname(file.name);
  if (ext && ext !== '.') return ext;
  if (file.type.startsWith('image/')) return '.jpg';
  if (file.type.startsWith('audio/')) return '.mp3';
  if (file.type.startsWith('video/')) return '.mp4';
  if (file.type === 'application/pdf') return '.pdf';
  return '.bin';
}

function buildPublicUploadUrl(req: NextRequest, filename: string): string {
  const hostHeader =
    req.headers.get('x-forwarded-host') ||
    req.headers.get('host') ||
    'wajato.ftech-apps.com.br';
  const protoHeader = req.headers.get('x-forwarded-proto') || 'https';
  const configuredBase =
    process.env.NEXT_PUBLIC_APP_URL || `${protoHeader}://${hostHeader}`;
  return `${configuredBase.replace(/\/$/, '')}/api/uploads/${filename}`;
}

async function persistUploadedFile(file: File) {
  const extension = resolveUploadExtension(file);
  const randomSuffix = Math.random().toString(36).substring(2, 9);
  const filename = `media_${Date.now()}_${randomSuffix}${extension}`;

  const uploadDir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(uploadDir, filename), buffer);
  return { filename, size: buffer.length };
}

/**
 * POST /api/uploads
 * Upload de arquivos de mídia (imagens WebP/JPG/PNG) para campanhas e templates.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ message: 'Não autorizado' }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json(
        { message: 'Nenhum arquivo enviado' },
        { status: 400 }
      );
    }

    if (
      !ALLOWED_UPLOAD_TYPES.has(file.type) &&
      !ALLOWED_EXT_REGEX.test(file.name)
    ) {
      return NextResponse.json(
        { message: 'Formato de arquivo não suportado.' },
        { status: 400 }
      );
    }

    const { filename, size } = await persistUploadedFile(file);

    return NextResponse.json({
      success: true,
      url: buildPublicUploadUrl(req, filename),
      relativeUrl: `/api/uploads/${filename}`,
      filename,
      size,
      type: file.type || 'image/webp',
    });
  } catch (error: unknown) {
    logger.error(
      'Erro no upload de mídia:',
      error instanceof Error ? error : { error: String(error) }
    );
    return NextResponse.json(
      {
        message:
          error instanceof Error
            ? error.message
            : 'Erro ao processar o upload do arquivo',
      },
      { status: 500 }
    );
  }
}
