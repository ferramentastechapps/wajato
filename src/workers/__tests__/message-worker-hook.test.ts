import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  handlePreflightWhatsAppCheck,
  processAntiBanHookStep,
  type HookCampaignLogLike,
} from '../message-worker-hook';
import { prisma } from '../../lib/prisma';
import { evolutionApi } from '../../lib/evolution';
import {
  getNextWhatsAppInstance,
  reportChipFailure,
  reportChipSuccess,
} from '../../lib/chip-router';
import { handleFailedMessageDelivery } from '../message-worker-post-send';
import {
  checkAndUpdateCampaignStatus,
  computeBatchAwareNextDelayMs,
  scheduleNextInCampaign,
} from '../message-worker-status';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    whatsAppInstance: {
      findUnique: vi.fn().mockResolvedValue({
        dailyMsgCount: 0,
        dailyLimitToday: 200,
        maxDailyLimit: 200,
      }),
    },
    messageLog: {
      update: vi.fn().mockResolvedValue({}),
    },
    campaign: {
      update: vi.fn().mockResolvedValue({}),
    },
  },
}));

vi.mock('../../lib/evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn(),
    checkWhatsAppNumber: vi.fn(),
  },
  extractSentMessageId: vi.fn().mockReturnValue('HOOK_MSG_1'),
}));

vi.mock('../../lib/chip-router', () => ({
  getNextWhatsAppInstance: vi.fn(),
  reportChipFailure: vi.fn().mockResolvedValue(undefined),
  reportChipSuccess: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../lib/queue', () => ({
  queueMessage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../lib/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../../lib/message-log-tracking', () => ({
  recordMessageLogHookTracking: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../lib/crm-pipeline', () => ({
  advanceContactCrmStage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../message-worker-post-send', () => ({
  handleFailedMessageDelivery: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../message-worker-status', () => ({
  checkAndUpdateCampaignStatus: vi.fn().mockResolvedValue(undefined),
  computeBatchAwareNextDelayMs: vi.fn().mockResolvedValue(5000),
  isTransientSocketError: vi.fn().mockReturnValue(false),
  scheduleNextInCampaign: vi.fn().mockResolvedValue(undefined),
}));

function makeLog(
  overrides: Partial<HookCampaignLogLike> = {},
  templateOverrides: Partial<HookCampaignLogLike['campaign']['template']> = {}
): HookCampaignLogLike {
  return {
    hookStatus: null,
    campaign: {
      id: 'camp-1',
      delayMin: 5,
      delayMax: 10,
      batchSize: 0,
      batchCooldown: 600,
      template: {
        enableHook: true,
        hookMessage: 'Olá {{nome}}, tudo bem?',
        hookVariants: [],
        hookMode: 'ON_REPLY',
        hookDelay: 15,
        ...templateOverrides,
      },
    },
    ...overrides,
  };
}

describe('processAntiBanHookStep', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(evolutionApi.checkWhatsAppNumber).mockResolvedValue({
      exists: true,
      jid: '5522992820494@s.whatsapp.net',
      name: null,
    });
  });

  it('blocks the campaign when the WhatsApp preflight check fails', async () => {
    vi.mocked(getNextWhatsAppInstance).mockResolvedValueOnce('chip-1');
    vi.mocked(evolutionApi.checkWhatsAppNumber).mockRejectedValueOnce(
      new Error('404 route unavailable')
    );

    const stopSend = await handlePreflightWhatsAppCheck({
      phone: '5522992820494',
      contactId: 'contact-1',
      campaignId: 'camp-1',
      messageLogId: 'log-1',
      existingTags: [],
      campaignAllowedInstances: null,
      isOnlyMature: true,
    });

    expect(stopSend).toBe(true);
    expect(prisma.messageLog.update).toHaveBeenCalledWith({
      where: { id: 'log-1' },
      data: {
        status: 'FAILED',
        error: 'Verificação pré-envio indisponível; mensagem não enviada',
      },
    });
    expect(prisma.campaign.update).toHaveBeenCalledWith({
      where: { id: 'camp-1' },
      data: { status: 'PAUSED' },
    });
  });

  it('bloqueia envio direto do template principal quando envio do gancho falha no primário e fallback', async () => {
    vi.mocked(getNextWhatsAppInstance)
      .mockResolvedValueOnce('chip-1')
      .mockResolvedValueOnce('chip-2');
    vi.mocked(evolutionApi.sendTextMessage)
      .mockRejectedValueOnce(new Error('timeout'))
      .mockRejectedValueOnce(new Error('socket error'));

    const stopMainSend = await processAntiBanHookStep({
      log: makeLog(),
      phone: '5522992820494',
      contactId: 'contact-1',
      contactName: 'Marcelo',
      groupLink: '',
      campaignId: 'camp-1',
      messageLogId: 'log-1',
      campaignAllowedInstances: null,
      isOnlyMature: true,
    });

    expect(stopMainSend).toBe(true);
    expect(reportChipFailure).toHaveBeenCalledTimes(2);
    expect(handleFailedMessageDelivery).toHaveBeenCalledWith({
      messageLogId: 'log-1',
      campaignId: 'camp-1',
      contactId: 'contact-1',
      phone: '5522992820494',
      activeInstanceName: 'chip-1',
      lastErrorMsg: 'socket error',
    });
    expect(prisma.messageLog.update).not.toHaveBeenCalled();
  });

  it('impede envio direto do template principal quando hookStatus já é SENT em modo ON_REPLY', async () => {
    const stopMainSend = await processAntiBanHookStep({
      log: makeLog({ hookStatus: 'SENT' }, { hookMode: 'ON_REPLY' }),
      phone: '5522992820494',
      contactId: 'contact-1',
      contactName: 'Marcelo',
      groupLink: '',
      campaignId: 'camp-1',
      messageLogId: 'log-1',
      campaignAllowedInstances: null,
      isOnlyMature: true,
    });

    expect(stopMainSend).toBe(true);
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
    expect(scheduleNextInCampaign).toHaveBeenCalledWith('camp-1', 1000);
  });

  it('permite envio do template principal quando hookStatus é SENT em modo DELAY (retomada)', async () => {
    const stopMainSend = await processAntiBanHookStep({
      log: makeLog({ hookStatus: 'SENT' }, { hookMode: 'DELAY' }),
      phone: '5522992820494',
      contactId: 'contact-1',
      contactName: 'Marcelo',
      groupLink: '',
      campaignId: 'camp-1',
      messageLogId: 'log-1',
      campaignAllowedInstances: null,
      isOnlyMature: true,
    });

    expect(stopMainSend).toBe(false);
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });

  it('envia saudação fallback mesmo se hookMessage e hookVariants estiverem vazios quando enableHook=true', async () => {
    vi.mocked(getNextWhatsAppInstance).mockResolvedValueOnce('chip-1');
    vi.mocked(evolutionApi.sendTextMessage).mockResolvedValueOnce({
      key: { id: 'HOOK_MSG_1' },
    });

    const stopMainSend = await processAntiBanHookStep({
      log: makeLog({}, { hookMessage: null, hookVariants: [] }),
      phone: '5522992820494',
      contactId: 'contact-1',
      contactName: 'Marcelo',
      groupLink: '',
      campaignId: 'camp-1',
      messageLogId: 'log-1',
      campaignAllowedInstances: null,
      isOnlyMature: true,
    });

    expect(stopMainSend).toBe(true);
    expect(evolutionApi.sendTextMessage).toHaveBeenCalledWith(
      'chip-1',
      '5522992820494',
      'Olá Marcelo, tudo bem?'
    );
    expect(reportChipSuccess).toHaveBeenCalledWith('chip-1');
    expect(checkAndUpdateCampaignStatus).toHaveBeenCalledWith('camp-1');
    expect(computeBatchAwareNextDelayMs).toHaveBeenCalled();
    expect(scheduleNextInCampaign).toHaveBeenCalledWith('camp-1', 5000);
  });

  it('retorna false quando enableHook está desabilitado', async () => {
    const stopMainSend = await processAntiBanHookStep({
      log: makeLog({}, { enableHook: false }),
      phone: '5522992820494',
      contactId: 'contact-1',
      contactName: 'Marcelo',
      groupLink: '',
      campaignId: 'camp-1',
      messageLogId: 'log-1',
      campaignAllowedInstances: null,
      isOnlyMature: true,
    });

    expect(stopMainSend).toBe(false);
    expect(evolutionApi.sendTextMessage).not.toHaveBeenCalled();
  });
});
