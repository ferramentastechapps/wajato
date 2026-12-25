import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { sendSystemAlert } from '../system-alert';
import { prisma } from '../prisma';
import { evolutionApi } from '../evolution';

vi.mock('../prisma', () => ({
  prisma: {
    company: {
      findUnique: vi.fn(),
    },
    chatbotConfig: {
      findUnique: vi.fn(),
    },
    whatsAppInstance: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('../evolution', () => ({
  evolutionApi: {
    sendTextMessage: vi.fn(),
  },
}));

vi.mock('../logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const companyFindUnique = prisma.company.findUnique as unknown as Mock;
const configFindUnique = prisma.chatbotConfig.findUnique as unknown as Mock;
const instanceFindMany = prisma.whatsAppInstance.findMany as unknown as Mock;
const sendTextMessage = evolutionApi.sendTextMessage as unknown as Mock;

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.OWNER_ALERT_PHONE;
  companyFindUnique.mockResolvedValue(null);
  configFindUnique.mockResolvedValue({ ownerAlertPhone: '5516999990000' });
  instanceFindMany.mockResolvedValue([]);
  sendTextMessage.mockResolvedValue({ key: { id: 'msg-1' } });
});

describe('sendSystemAlert', () => {
  it('envia exclusivamente pela instância oficial conectada (mesmo sem allowCampaigns)', async () => {
    instanceFindMany.mockResolvedValueOnce([{ name: 'oficial-1' }]);

    const sent = await sendSystemAlert('📵 *Chip Desconectado*');

    expect(sent).toBe(true);
    expect(instanceFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'CONNECTED',
          isOfficial: true,
        },
        take: 1,
      })
    );
    expect(sendTextMessage).toHaveBeenCalledWith(
      'oficial-1',
      '5516999990000',
      '📵 *Chip Desconectado*'
    );
  });

  it('não faz fallback para chips não oficiais quando não há instância oficial conectada', async () => {
    instanceFindMany.mockResolvedValue([]);

    const sent = await sendSystemAlert('📵 *Chip Desconectado*');

    expect(sent).toBe(false);
    expect(sendTextMessage).not.toHaveBeenCalled();
  });

  it('prioriza instância oficial e telefone da empresa quando companyId é informado', async () => {
    companyFindUnique.mockResolvedValueOnce({
      ownerAlertPhone: '5516988887777',
    });
    configFindUnique.mockResolvedValueOnce(null);
    instanceFindMany.mockResolvedValueOnce([{ name: 'oficial-emp-2' }]);

    const sent = await sendSystemAlert('⚠️ Alerta', { companyId: 'emp-2' });

    expect(sent).toBe(true);
    expect(instanceFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'CONNECTED',
          isOfficial: true,
          companyId: 'emp-2',
        },
        take: 1,
      })
    );
    expect(sendTextMessage).toHaveBeenCalledWith(
      'oficial-emp-2',
      '5516988887777',
      '⚠️ Alerta'
    );
  });

  it('usa instância oficial global se a empresa informada não tiver oficial própria conectada', async () => {
    instanceFindMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ name: 'oficial-global' }]);

    const sent = await sendSystemAlert('⚠️ Alerta', {
      companyId: 'emp-sem-oficial',
    });

    expect(sent).toBe(true);
    expect(instanceFindMany).toHaveBeenCalledTimes(2);
    expect(sendTextMessage).toHaveBeenCalledWith(
      'oficial-global',
      '5516999990000',
      '⚠️ Alerta'
    );
  });

  it('retorna false sem tentar enviar quando não há telefone do dono configurado', async () => {
    configFindUnique.mockResolvedValueOnce({ ownerAlertPhone: '' });

    const sent = await sendSystemAlert('⚠️ Alerta');

    expect(sent).toBe(false);
    expect(instanceFindMany).not.toHaveBeenCalled();
    expect(sendTextMessage).not.toHaveBeenCalled();
  });
});
