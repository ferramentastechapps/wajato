import zlib from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { _resetRateLimits, handleChatbotIncoming } from '../chatbot-processor';
import { evolutionApi } from '../evolution';
import { callLunaChatCompletions, isLunaProvider } from '../luna-ai';
import { prisma } from '../prisma';
import { sendSystemAlert } from '../system-alert';
import { makeChatbotConfig } from './chatbot-test-fixtures';

vi.mock('../chatbot-memory', async () => {
  const actual =
    await vi.importActual<typeof import('../chatbot-memory')>(
      '../chatbot-memory'
    );
  return {
    ...actual,
    getContactMemory: vi.fn().mockResolvedValue(null),
    extractAndUpdateMemoryAsync: vi.fn(),
  };
});

vi.mock('../redis', () => ({
  redisConnection: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    exists: vi.fn().mockResolvedValue(0),
    del: vi.fn().mockResolvedValue(1),
    incr: vi.fn().mockResolvedValue(1),
    expire: vi.fn().mockResolvedValue(1),
  },
}));

vi.mock('../crm-pipeline', () => ({
  advanceContactCrmStage: vi.fn().mockResolvedValue(true),
  getDefaultNewLeadStageId: vi.fn().mockResolvedValue('stage-new-lead'),
}));

vi.mock('../prisma', () => ({
  prisma: {
    contact: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
    company: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
    },
    messageLog: { findFirst: vi.fn().mockResolvedValue(null) },
    chatbotConfig: { findUnique: vi.fn(), create: vi.fn() },
    chatbotRule: { findMany: vi.fn().mockResolvedValue([]) },
    chatbotLog: {
      create: vi.fn(),
      findMany: vi.fn().mockResolvedValue([]),
    },
    chatMessage: { findMany: vi.fn().mockResolvedValue([]) },
    whatsAppInstance: { findUnique: vi.fn().mockResolvedValue(null) },
    subscription: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn().mockResolvedValue({}),
    sendMediaMessage: vi.fn().mockResolvedValue({}),
    findMessages: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../luna-ai', () => ({
  isLunaProvider: vi.fn().mockReturnValue(true),
  callLunaChatCompletions: vi.fn(),
}));

vi.mock('../system-alert', () => ({
  sendSystemAlert: vi.fn().mockResolvedValue(true),
}));

vi.mock('../warmup-schedule', () => ({
  isWithinBusinessHours: vi.fn().mockReturnValue(true),
}));

function buildPdfBase64(text: string): string {
  const escaped = text
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
  const content = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
  const compressed = zlib.deflateSync(Buffer.from(content, 'latin1'));
  const header = Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Length ${compressed.length} /Filter /FlateDecode >>\nstream\n`,
    'latin1'
  );
  const footer = Buffer.from('\nendstream\nendobj\n%%EOF', 'latin1');
  return Buffer.concat([header, compressed, footer]).toString('base64');
}

describe('Chatbot pipeline com comprovante', () => {
  const originalGeminiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    _resetRateLimits();
    process.env.GEMINI_API_KEY = 'test-luna-key';
    vi.mocked(isLunaProvider).mockReturnValue(true);
    vi.mocked(prisma.chatbotConfig.findUnique).mockResolvedValue(
      makeChatbotConfig({ aiEnabled: true })
    );
    vi.mocked(prisma.chatbotRule.findMany).mockResolvedValue([]);
    vi.mocked(prisma.chatMessage.findMany).mockResolvedValue([]);
    vi.mocked(prisma.chatbotLog.findMany).mockResolvedValue([]);
    vi.mocked(prisma.subscription.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.contact.findFirst).mockResolvedValue(null);
    vi.mocked(prisma.contact.create).mockResolvedValue({
      id: 'contact-chatbot-1',
    } as never);
    vi.mocked(prisma.subscription.create).mockResolvedValue({
      id: 'sub-chatbot-1',
    } as never);
  });

  afterEach(() => {
    process.env.GEMINI_API_KEY = originalGeminiKey;
  });

  it('confirma pagamento quando IA processa imagem de comprovante e cadastra novo assinante', async () => {
    const imgBase64 = Buffer.from('pix-receipt-jpg').toString('base64');
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      'Vi seu comprovante aqui, pagamento confirmado! ✅ Já atualizei sua assinatura.\n[[SIGMA_ACTION:CONFIRM_PAYMENT:months=1;connections=1;amount=R$ 20,00]]'
    );

    await handleChatbotIncoming(
      '5511987072081',
      'Oie bom dia, vou assinar um mês por enquanto',
      'cineon',
      {
        mediaAttachments: [
          { mediaType: 'image', mimeType: 'image/jpeg', base64: imgBase64 },
        ],
      }
    );

    expect(prisma.subscription.create).toHaveBeenCalledTimes(1);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(1);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'cineon',
      '5511987072081',
      'Vi seu comprovante aqui, pagamento confirmado! ✅ Já atualizei sua assinatura.',
      expect.any(Number)
    );
    expect(sendSystemAlert).toHaveBeenCalledWith(
      expect.stringContaining('Pagamento confirmado pela IA (comprovante)')
    );
  });

  it('garante envio da frase "Pagamento confirmado" quando a resposta da IA omite o termo', async () => {
    const imgBase64 = Buffer.from('pix-receipt-jpg').toString('base64');
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      'Recebi seu comprovante, obrigada! 😊\n[[SIGMA_ACTION:CONFIRM_PAYMENT:months=1;connections=1]]'
    );

    await handleChatbotIncoming('5511987072081', '', 'cineon', {
      mediaAttachments: [
        { mediaType: 'image', mimeType: 'image/jpeg', base64: imgBase64 },
      ],
    });

    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'cineon',
      '5511987072081',
      expect.stringContaining('Pagamento confirmado!'),
      expect.any(Number)
    );
  });

  it('lê texto de comprovante em PDF e envia para a IA analisar e confirmar', async () => {
    const pdfBase64 = buildPdfBase64('Comprovante Pix Pago R$ 20,00 Cine On');
    vi.mocked(callLunaChatCompletions).mockResolvedValueOnce(
      'Recebi o comprovante em PDF, pagamento confirmado! ✅\n[[SIGMA_ACTION:CONFIRM_PAYMENT:months=1;connections=1;amount=R$ 20,00]]'
    );

    await handleChatbotIncoming('5511987072081', '', 'cineon', {
      mediaAttachments: [
        {
          mediaType: 'document',
          mimeType: 'application/pdf',
          fileName: 'comprovante-pix.pdf',
          base64: pdfBase64,
        },
      ],
    });

    const promptArg = String(
      vi.mocked(callLunaChatCompletions).mock.calls[0][1][0].content
    );
    expect(promptArg).toContain('comprovante-pix.pdf');
    expect(promptArg).toContain('Comprovante Pix Pago R$ 20,00 Cine On');
    expect(prisma.subscription.create).toHaveBeenCalledTimes(1);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'cineon',
      '5511987072081',
      'Recebi o comprovante em PDF, pagamento confirmado! ✅',
      expect.any(Number)
    );
  });
});
