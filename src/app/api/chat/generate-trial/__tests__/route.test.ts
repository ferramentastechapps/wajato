import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../route';
import { getSessionUser } from '@/lib/auth';
import { createTrialForLead } from '@/lib/sigma-agent';
import { evolutionApi } from '@/lib/evolution';
import { recordChatMessage } from '@/lib/chat-store';
import { resolveChatbotConfig } from '@/lib/chatbot/company-and-rules';
import { ZUXO_TRIAL_FOLLOWUP_MESSAGES } from '@/lib/trial-dispatch';

vi.mock('@/lib/auth', () => ({
  getSessionUser: vi.fn(),
}));

vi.mock('@/lib/sigma-agent', () => ({
  createTrialForLead: vi.fn(),
}));

vi.mock('@/lib/evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn().mockResolvedValue({ key: { id: 'wamid.trial1' } }),
    sendMediaMessage: vi
      .fn()
      .mockResolvedValue({ key: { id: 'wamid.media1' } }),
    sendButtonMessage: vi
      .fn()
      .mockResolvedValue({ key: { id: 'wamid.trial1' } }),
  },
  extractSentMessageId: vi.fn().mockReturnValue('wamid.trial1'),
}));

vi.mock('@/lib/chat-store', () => ({
  recordChatMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/chatbot/company-and-rules', () => ({
  resolveChatbotConfig: vi.fn().mockResolvedValue({
    id: 'cfg-1',
    trialPanelConfig: '{"plusUrl":"https://painel.test"}',
  }),
}));

vi.mock('@/lib/repositories/chat-repository', () => ({
  assignDefaultPreferredInstanceIfMissing: vi.fn().mockResolvedValue(undefined),
  findFirstConnectedInstanceName: vi.fn().mockResolvedValue('alanjota'),
  findContactCompanyIdByPhone: vi.fn().mockResolvedValue('comp-1'),
  recordManualPanelTrialLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    contact: {
      findUnique: vi.fn().mockResolvedValue({ companyId: 'comp-1' }),
    },
    chatbotLog: {
      create: vi.fn().mockResolvedValue({}),
    },
  },
}));

function makeReq(body: Record<string, unknown>) {
  return new Request('http://localhost/api/chat/generate-trial', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/chat/generate-trial', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSessionUser).mockResolvedValue({
      id: 'user-1',
      username: 'admin',
    } as Awaited<ReturnType<typeof getSessionUser>>);
  });

  it('retorna 401 sem sessão autenticada', async () => {
    vi.mocked(getSessionUser).mockResolvedValueOnce(null);
    const res = await POST(
      makeReq({ remoteJid: '554388246012@s.whatsapp.net' })
    );
    expect(res.status).toBe(401);
  });

  it('rejeita grupos', async () => {
    const res = await POST(makeReq({ remoteJid: '120363012345@g.us' }));
    expect(res.status).toBe(400);
  });

  it('gera e envia teste grátis com padrão zuxo e grava no histórico', async () => {
    vi.mocked(createTrialForLead).mockResolvedValueOnce({
      success: true,
      message: '✅ *Seu teste grátis está liberado!*',
    });

    const res = await POST(
      makeReq({
        instanceName: 'alanjota',
        remoteJid: '554388246012@s.whatsapp.net',
      })
    );

    expect(res.status).toBe(200);
    expect(createTrialForLead).toHaveBeenCalledWith(
      '554388246012',
      'zuxo',
      '{"plusUrl":"https://painel.test"}',
      { force: false, instanceName: 'alanjota' }
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'alanjota',
      '554388246012',
      '✅ *Seu teste grátis está liberado!*',
      1000
    );
    expect(recordChatMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        instanceName: 'alanjota',
        remoteJid: '554388246012@s.whatsapp.net',
        phone: '554388246012',
        fromMe: true,
        body: '✅ *Seu teste grátis está liberado!*',
      })
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      2,
      'alanjota',
      '554388246012',
      ZUXO_TRIAL_FOLLOWUP_MESSAGES[0],
      expect.any(Number)
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      3,
      'alanjota',
      '554388246012',
      ZUXO_TRIAL_FOLLOWUP_MESSAGES[1],
      expect.any(Number)
    );
    expect(recordChatMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        body: ZUXO_TRIAL_FOLLOWUP_MESSAGES[0],
      })
    );
    expect(recordChatMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        body: ZUXO_TRIAL_FOLLOWUP_MESSAGES[1],
      })
    );
  });

  it('retorna 409 e não envia mensagem quando o teste já existe sem force', async () => {
    vi.mocked(createTrialForLead).mockResolvedValueOnce({
      success: false,
      message: 'Você já gerou um teste grátis neste aplicativo.',
      data: { alreadyExists: true, appKey: 'zuxo' },
    });

    const res = await POST(
      makeReq({
        instanceName: 'alanjota',
        remoteJid: '554388246012@s.whatsapp.net',
        app: 'zuxo',
      })
    );

    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.alreadyExists).toBe(true);
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('gera e envia teste grátis em texto clicável sem crases', async () => {
    vi.mocked(createTrialForLead).mockResolvedValueOnce({
      success: true,
      message:
        '✅ *Seu teste grátis está liberado!*\n\n*Código:* slim\n*Usuário:* u123\n*Senha:* p456',
      data: {
        serverCode: 'slim',
        username: 'u123',
        password: 'p456',
        hideDns: true,
      },
    });

    const res = await POST(
      makeReq({
        instanceName: 'alanjota',
        remoteJid: '554388246012@s.whatsapp.net',
      })
    );

    expect(res.status).toBe(200);
    expect(evolutionApi.sendButtonMessage).not.toHaveBeenCalled();
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'alanjota',
      '554388246012',
      '✅ *Seu teste grátis está liberado!*\n\n*Código:* slim\n*Usuário:* u123\n*Senha:* p456',
      1000
    );
  });

  it('permite forçar novo teste quando force=true', async () => {
    vi.mocked(createTrialForLead).mockResolvedValueOnce({
      success: true,
      message: '✅ *Novo teste!*',
    });

    const res = await POST(
      makeReq({
        instanceName: 'alanjota',
        remoteJid: '554388246012@s.whatsapp.net',
        app: 'unitv',
        force: true,
      })
    );

    expect(res.status).toBe(200);
    expect(createTrialForLead).toHaveBeenCalledWith(
      '554388246012',
      'unitv',
      '{"plusUrl":"https://painel.test"}',
      { force: true, instanceName: 'alanjota' }
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(1);
  });

  it('envia o tutorial do Media Station X antes dos dados quando app=msx e agentMedia está configurado', async () => {
    const msxTutorialText = 'Tutorial MSX com msx-view.com e Código: slim';
    vi.mocked(resolveChatbotConfig).mockResolvedValueOnce({
      id: 'cfg-1',
      trialPanelConfig: '{"plusUrl":"https://painel.test"}',
      agentMedia: JSON.stringify({
        msxTutorialText,
        msxIconUrl: '/api/uploads/msx.webp',
        msxVideoUrl: '/api/uploads/msx.mp4',
      }),
    } as never);
    vi.mocked(createTrialForLead).mockResolvedValueOnce({
      success: true,
      message:
        '✅ *Seu teste grátis está liberado!*\n\n*Código:* slim\n*Usuário:* u123\n*Senha:* p456',
      data: {
        appKey: 'msx',
        serverCode: 'slim',
        username: 'u123',
        password: 'p456',
        hideDns: true,
      },
    });

    const res = await POST(
      makeReq({
        instanceName: 'alanjota',
        remoteJid: '554388246012@s.whatsapp.net',
        app: 'msx',
      })
    );

    expect(res.status).toBe(200);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledTimes(2);
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      1,
      'alanjota',
      '554388246012',
      msxTutorialText
    );
    expect(evolutionApi.sendTextMessage).toHaveBeenNthCalledWith(
      2,
      'alanjota',
      '554388246012',
      '✅ *Seu teste grátis está liberado!*\n\n*Código:* slim\n*Usuário:* u123\n*Senha:* p456',
      1000
    );
    expect(evolutionApi.sendMediaMessage).toHaveBeenCalledTimes(2);
  });
});
