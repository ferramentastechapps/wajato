import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getNextWhatsAppInstance,
  reportChipSuccess,
  reportChipFailure,
  generateDailyLimitWithJitter,
  resetDailyMsgCounters,
  ensureDailyChipCountersReset,
} from '../chip-router';
import { prisma } from '../prisma';
import { redisConnection } from '../redis';
import { getConnectionState } from '../evolution/instance-lifecycle';

vi.mock('../redis', () => {
  return {
    redisConnection: {
      get: vi.fn().mockResolvedValue(null),
      set: vi.fn().mockResolvedValue('OK'),
      del: vi.fn().mockResolvedValue(1),
      incr: vi.fn(),
      expire: vi.fn(),
      zremrangebyscore: vi.fn().mockResolvedValue(0),
      zcard: vi.fn().mockResolvedValue(0),
    },
  };
});

vi.mock('../evolution/instance-lifecycle', () => ({
  getConnectionState: vi.fn().mockResolvedValue('CONNECTED'),
}));

vi.mock('../prisma', () => {
  return {
    prisma: {
      whatsAppInstance: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
    },
  };
});

type WhatsAppInstanceRow = NonNullable<
  Awaited<ReturnType<typeof prisma.whatsAppInstance.findUnique>>
>;

// Helper para criar fixture de instância completa (com todos campos do schema atual)
const makeInstance = (overrides: Partial<WhatsAppInstanceRow> = {}) => ({
  id: '1',
  name: 'chip-1',
  status: 'CONNECTED',
  phone: '123',
  qrCode: null,
  profileName: null,
  profilePicUrl: null,
  proxy: null, // campo adicionado no schema (fase 1)
  dailyMsgCount: 0,
  campaignDailyMsgCount: 0,
  warmupDailyMsgCount: 0,
  healthScore: 100,
  unrepliedMsgCount: 0,
  maxUnrepliedLimit: 20,
  unrepliedBlockEnabled: true,
  allowCampaigns: true, // campo adicionado para controle de disparo
  maxDailyLimit: 200, // capacidade máxima base diária (schema atual)
  dailyLimitToday: 200, // limite dinâmico sorteado para hoje (schema atual)
  campaignDailyLimit: 200,
  warmupDailyLimit: 100,
  inheritPreviousDayLimits: false,
  autoWarmup: false,
  warmupStage: 'FOUNDATION', // fase de aquecimento (schema atual)
  companyId: null, // empresa vinculada à instância (schema atual)
  autoWarmup: false,
  isOfficial: false, // campo adicionado no schema
  updatedAt: new Date(),
  ...overrides,
});

describe('Chip Router Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getConnectionState).mockResolvedValue('CONNECTED');
    vi.mocked(redisConnection.get).mockResolvedValue(null);
    vi.mocked(redisConnection.set).mockResolvedValue('OK');
    const typedRedis = redisConnection as unknown as {
      zremrangebyscore: ReturnType<typeof vi.fn>;
      zcard: ReturnType<typeof vi.fn>;
    };
    typedRedis.zremrangebyscore.mockResolvedValue(0);
    typedRedis.zcard.mockResolvedValue(0);
  });

  describe('getNextWhatsAppInstance', () => {
    it('deve lançar erro se não houver chips habilitados para disparo', async () => {
      // Busca principal (saúde > 20) e fallback de recuperação (saúde > 0) voltam vazias
      vi.mocked(prisma.whatsAppInstance.findMany)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      await expect(getNextWhatsAppInstance()).rejects.toThrow();
      expect(prisma.whatsAppInstance.findMany).toHaveBeenCalledTimes(2);
      // A 2ª chamada é o fallback que relaxa a saúde mínima para > 0 (evita travamento total)
      expect(prisma.whatsAppInstance.findMany).toHaveBeenNthCalledWith(2, {
        where: expect.objectContaining({ healthScore: { gt: 0 } }),
      });
    });

    it('deve priorizar a instância com menor dailyMsgCount e maior healthScore', async () => {
      const mockInstances = [
        makeInstance({ name: 'chip-1', dailyMsgCount: 10, healthScore: 90 }),
        makeInstance({ name: 'chip-2', dailyMsgCount: 5, healthScore: 80 }),
        makeInstance({ name: 'chip-3', dailyMsgCount: 5, healthScore: 95 }),
      ];

      vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
        mockInstances[2], // menor msg count, maior health → selecionada
        mockInstances[1],
        mockInstances[0],
      ]);

      const result = await getNextWhatsAppInstance();
      expect(result).toBe('chip-3');
    });

    it('deve ignorar chip se ele atingir o limite de mensagens sem resposta com protecao ativada', async () => {
      const mockInstances = [
        // Chip-1 atingiu o limite (20/20) com proteção ativada -> deve ser ignorado
        makeInstance({
          name: 'chip-1',
          dailyMsgCount: 2,
          healthScore: 90,
          unrepliedMsgCount: 20,
          maxUnrepliedLimit: 20,
          unrepliedBlockEnabled: true,
        }),
        // Chip-2 tem envios sem resposta mas proteção está desativada -> deve ser aceito
        makeInstance({
          name: 'chip-2',
          dailyMsgCount: 5,
          healthScore: 80,
          unrepliedMsgCount: 25,
          maxUnrepliedLimit: 20,
          unrepliedBlockEnabled: false,
        }),
      ];

      vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
        mockInstances[0],
        mockInstances[1],
      ]);

      const result = await getNextWhatsAppInstance();
      // Deve pular o chip-1 e selecionar o chip-2
      expect(result).toBe('chip-2');
    });

    it('deve respeitar o limite dinâmico (dailyLimitToday) de cada chip com jitter', async () => {
      const mockInstances = [
        // Chip-1 atingiu o teto sorteado de hoje (194 msgs)
        makeInstance({
          name: 'chip-1',
          dailyMsgCount: 195,
          dailyLimitToday: 194,
          healthScore: 95,
        }),
        // Chip-2 ainda tem margem (180 de 198 msgs)
        makeInstance({
          name: 'chip-2',
          dailyMsgCount: 180,
          dailyLimitToday: 198,
          healthScore: 85,
        }),
      ];

      vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
        mockInstances[0],
        mockInstances[1],
      ]);

      const result = await getNextWhatsAppInstance();
      expect(result).toBe('chip-2');
    });

    it('deve respeitar o limite separado de disparo (campaignDailyLimit) independente do aquecimento', async () => {
      const mockInstances = [
        // Chip-1 atingiu o limite de disparo (50/50), mesmo tendo saldo total (200)
        makeInstance({
          name: 'chip-1',
          dailyMsgCount: 50,
          campaignDailyMsgCount: 50,
          campaignDailyLimit: 50,
          warmupDailyMsgCount: 0,
          warmupDailyLimit: 100,
          dailyLimitToday: 200,
          healthScore: 100,
        }),
        // Chip-2 aqueceu 90 msgs hoje, mas só disparou 10/50 em campanhas -> elegível
        makeInstance({
          name: 'chip-2',
          dailyMsgCount: 100,
          campaignDailyMsgCount: 10,
          campaignDailyLimit: 50,
          warmupDailyMsgCount: 90,
          warmupDailyLimit: 100,
          dailyLimitToday: 200,
          healthScore: 90,
        }),
      ];

      vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce(
        mockInstances
      );

      const result = await getNextWhatsAppInstance();
      expect(result).toBe('chip-2');
    });

    it('deve fazer rodízio LRU real entre chips mesmo com dailyMsgCount/health/hourBonus diferentes', async () => {
      const mockInstances = [
        makeInstance({ name: 'diogo', dailyMsgCount: 0, healthScore: 100 }),
        makeInstance({ name: 'bernardo', dailyMsgCount: 25, healthScore: 95 }),
        makeInstance({ name: 'marcelo', dailyMsgCount: 40, healthScore: 80 }),
      ];

      vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValue(
        mockInstances
      );

      // Diogo acabou de enviar (t=3000), Bernardo enviou antes (t=2000), Marcelo é o mais ocioso (t=1000)
      const lastUsedMap: Record<string, string> = {
        'chip:rotation:last_used:diogo': '3000',
        'chip:rotation:last_used:bernardo': '2000',
        'chip:rotation:last_used:marcelo': '1000',
        // Diogo até tem bônus máximo de leitura, mas não deve furar fila do rodízio
        [`chip:diogo:reads_hour:${(new Date().getUTCHours() - 3 + 24) % 24}`]:
          '20',
      };
      vi.mocked(redisConnection.get).mockImplementation(async (key) => {
        return lastUsedMap[String(key)] ?? null;
      });

      const first = await getNextWhatsAppInstance();
      expect(first).toBe('marcelo');

      // Simula que marcelo acabou de ser marcado como usado agora (t=4000)
      lastUsedMap['chip:rotation:last_used:marcelo'] = '4000';
      const second = await getNextWhatsAppInstance();
      expect(second).toBe('bernardo');

      lastUsedMap['chip:rotation:last_used:bernardo'] = '5000';
      const third = await getNextWhatsAppInstance();
      expect(third).toBe('diogo');
    });

    it('deve pular chip que atingiu o limite horário (60/h) mesmo com saldo diário', async () => {
      const mockInstances = [
        makeInstance({ name: 'diogo', dailyMsgCount: 0, healthScore: 100 }),
        makeInstance({ name: 'marcelo', dailyMsgCount: 30, healthScore: 90 }),
      ];
      vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce(
        mockInstances
      );

      const zcardMock = vi.mocked(
        (redisConnection as unknown as { zcard: ReturnType<typeof vi.fn> })
          .zcard
      );
      // Ordem corresponde a mockInstances: diogo=60 (bloqueado), marcelo=5 (livre)
      zcardMock.mockResolvedValueOnce(60).mockResolvedValueOnce(5);

      const result = await getNextWhatsAppInstance();
      expect(result).toBe('marcelo');
    });

    it('deve lançar NoChipAvailableError quando todos os chips atingirem o limite horário (60/h)', async () => {
      const mockInstances = [
        makeInstance({ name: 'diogo', dailyMsgCount: 60 }),
        makeInstance({ name: 'bernardo', dailyMsgCount: 60 }),
      ];
      vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce(
        mockInstances
      );

      const zcardMock = vi.mocked(
        (redisConnection as unknown as { zcard: ReturnType<typeof vi.fn> })
          .zcard
      );
      zcardMock.mockResolvedValueOnce(60).mockResolvedValueOnce(62);

      await expect(getNextWhatsAppInstance()).rejects.toMatchObject({
        name: 'NoChipAvailableError',
      });
    });

    it('não deve marcar último uso quando markUsed: false (check de pré-flight)', async () => {
      const mockInstances = [
        makeInstance({ name: 'bernardo', dailyMsgCount: 0 }),
        makeInstance({ name: 'marcelo', dailyMsgCount: 5 }),
      ];
      vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce(
        mockInstances
      );

      const result = await getNextWhatsAppInstance([], null, true, {
        markUsed: false,
      });
      expect(result).toBe('bernardo');
      expect(redisConnection.set).not.toHaveBeenCalled();
    });

    it('deve lançar NoChipAvailableError se allowedInstances não tiver nenhum chip conectado/disponível', async () => {
      vi.mocked(prisma.whatsAppInstance.findMany)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      await expect(
        getNextWhatsAppInstance([], ['bernardo', 'marcelo'], false)
      ).rejects.toMatchObject({
        name: 'NoChipAvailableError',
      });
    });

    it('deve lançar NoChipAvailableError no modo AUTO_MATURE sem nenhum chip habilitado', async () => {
      vi.mocked(prisma.whatsAppInstance.findMany)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      await expect(
        getNextWhatsAppInstance([], null, true)
      ).rejects.toMatchObject({
        name: 'NoChipAvailableError',
      });
    });

    it('deve lançar NoChipAvailableError sem nenhuma instância conectada e saudável', async () => {
      vi.mocked(prisma.whatsAppInstance.findMany)
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      await expect(
        getNextWhatsAppInstance([], null, false)
      ).rejects.toMatchObject({
        name: 'NoChipAvailableError',
      });
    });
  });

  describe('generateDailyLimitWithJitter', () => {
    it('deve gerar limites com jitter na faixa de 190 a 210 para base 200', () => {
      for (let i = 0; i < 50; i++) {
        const val = generateDailyLimitWithJitter(200);
        expect(val).toBeGreaterThanOrEqual(190);
        expect(val).toBeLessThanOrEqual(210);
      }
    });

    it('deve permitir aumentar a capacidade base para 250 (faixa 240 a 260) ou 300 (faixa 290 a 310)', () => {
      for (let i = 0; i < 20; i++) {
        const val250 = generateDailyLimitWithJitter(250);
        expect(val250).toBeGreaterThanOrEqual(240);
        expect(val250).toBeLessThanOrEqual(260);

        const val300 = generateDailyLimitWithJitter(300);
        expect(val300).toBeGreaterThanOrEqual(290);
        expect(val300).toBeLessThanOrEqual(310);
      }
    });
  });

  describe('reportChipSuccess', () => {
    it('deve incrementar o dailyMsgCount e healthScore', async () => {
      vi.mocked(prisma.whatsAppInstance.updateMany).mockResolvedValueOnce({
        count: 1,
      });
      vi.mocked(prisma.whatsAppInstance.findUnique).mockResolvedValueOnce(
        makeInstance({ name: 'chip-1', dailyMsgCount: 1, healthScore: 95 })
      );

      await reportChipSuccess('chip-1');

      expect(prisma.whatsAppInstance.updateMany).toHaveBeenCalledWith({
        where: { name: 'chip-1' },
        data: {
          dailyMsgCount: { increment: 1 },
          healthScore: { increment: 1 },
          unrepliedMsgCount: { increment: 1 },
        },
      });
    });

    it('deve incrementar contadores separados quando informado CAMPAIGN ou WARMUP', async () => {
      vi.mocked(prisma.whatsAppInstance.updateMany).mockResolvedValue({
        count: 1,
      });
      vi.mocked(prisma.whatsAppInstance.findUnique).mockResolvedValue(
        makeInstance({ name: 'chip-1', dailyMsgCount: 1, healthScore: 95 })
      );

      await reportChipSuccess('chip-1', 'CAMPAIGN');
      expect(prisma.whatsAppInstance.updateMany).toHaveBeenNthCalledWith(1, {
        where: { name: 'chip-1' },
        data: {
          dailyMsgCount: { increment: 1 },
          campaignDailyMsgCount: { increment: 1 },
          healthScore: { increment: 1 },
          unrepliedMsgCount: { increment: 1 },
        },
      });

      await reportChipSuccess('chip-1', 'WARMUP');
      expect(prisma.whatsAppInstance.updateMany).toHaveBeenNthCalledWith(2, {
        where: { name: 'chip-1' },
        data: {
          dailyMsgCount: { increment: 1 },
          warmupDailyMsgCount: { increment: 1 },
          healthScore: { increment: 1 },
          unrepliedMsgCount: { increment: 1 },
        },
      });
    });

    it('deve limitar o healthScore a no máximo 100', async () => {
      vi.mocked(prisma.whatsAppInstance.updateMany).mockResolvedValueOnce({
        count: 1,
      });
      vi.mocked(prisma.whatsAppInstance.findUnique).mockResolvedValueOnce(
        makeInstance({ name: 'chip-1', dailyMsgCount: 1, healthScore: 101 })
      );

      await reportChipSuccess('chip-1');

      expect(prisma.whatsAppInstance.update).toHaveBeenCalledWith({
        where: { name: 'chip-1' },
        data: { healthScore: 100 },
      });
    });
  });

  describe('reportChipFailure', () => {
    it('deve rebaixar a saúde do chip em 3 pontos para erro genérico (timeout)', async () => {
      vi.mocked(prisma.whatsAppInstance.findUnique).mockResolvedValueOnce(
        makeInstance({ name: 'chip-1', healthScore: 80 })
      );

      await reportChipFailure('chip-1', 'Erro de Timeout');

      expect(prisma.whatsAppInstance.update).toHaveBeenCalledWith({
        where: { name: 'chip-1' },
        data: { healthScore: 77, status: 'CONNECTED' },
      });
    });

    it('deve desconectar o chip se a saúde zerar devido a erros genéricos repetidos', async () => {
      vi.mocked(prisma.whatsAppInstance.findUnique).mockResolvedValueOnce(
        makeInstance({ name: 'chip-1', healthScore: 3 })
      );

      await reportChipFailure('chip-1', 'Falha no envio');

      expect(prisma.whatsAppInstance.update).toHaveBeenCalledWith({
        where: { name: 'chip-1' },
        data: { healthScore: 0, status: 'DISCONNECTED' },
      });
    });

    it('deve desconectar o chip imediatamente se o erro contiver termos de desconexão', async () => {
      vi.mocked(prisma.whatsAppInstance.findUnique).mockResolvedValueOnce(
        makeInstance({ name: 'chip-1', healthScore: 90 })
      );

      // Desde o fix de oscilação (09/09), só logout/expiração explícita de sessão
      // conta como desconexão real; 'disconnected' genérico virou penalidade leve (-3)
      await reportChipFailure(
        'chip-1',
        'Session expired or instance logged out'
      );

      expect(prisma.whatsAppInstance.update).toHaveBeenCalledWith({
        where: { name: 'chip-1' },
        data: { healthScore: 70, status: 'DISCONNECTED' },
      });
    });
  });

  describe('resetDailyMsgCounters e ensureDailyChipCountersReset', () => {
    it('deve sincronizar dailyMsgCount com o contador de hoje em BRT no Redis e registrar a data do reset', async () => {
      // 2026-12-19 10:35 BRT = 13:35 UTC
      const now = new Date('2026-12-19T13:35:00.000Z');
      vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
        makeInstance({ id: 'id-marcelo', name: 'marcelo', maxDailyLimit: 200 }),
        makeInstance({ id: 'id-mara', name: 'mara', maxDailyLimit: 200 }),
      ]);
      vi.mocked(redisConnection.get)
        .mockResolvedValueOnce('9') // warmup:instance:daily:marcelo:2026-12-19
        .mockResolvedValueOnce(null); // warmup:instance:daily:mara:2026-12-19
      vi.mocked(prisma.whatsAppInstance.update).mockResolvedValue(
        makeInstance()
      );

      const ok = await resetDailyMsgCounters(now);

      expect(ok).toBe(true);
      expect(prisma.whatsAppInstance.update).toHaveBeenNthCalledWith(1, {
        where: { id: 'id-marcelo' },
        data: expect.objectContaining({
          dailyMsgCount: 9,
          dailyLimitToday: expect.any(Number),
        }),
      });
      expect(prisma.whatsAppInstance.update).toHaveBeenNthCalledWith(2, {
        where: { id: 'id-mara' },
        data: expect.objectContaining({
          dailyMsgCount: 0,
          dailyLimitToday: expect.any(Number),
        }),
      });
      expect(redisConnection.set).toHaveBeenCalledWith(
        'chip:daily_reset:last_date_brt',
        '2026-12-19',
        'EX',
        7 * 24 * 60 * 60
      );
    });

    it('não deve marcar data do reset se o banco falhar ao atualizar', async () => {
      const now = new Date('2026-12-19T13:35:00.000Z');
      vi.mocked(prisma.whatsAppInstance.findMany).mockRejectedValueOnce(
        new Error('database system is starting up')
      );

      const ok = await resetDailyMsgCounters(now);

      expect(ok).toBe(false);
      expect(redisConnection.set).not.toHaveBeenCalledWith(
        'chip:daily_reset:last_date_brt',
        expect.anything(),
        expect.anything(),
        expect.anything()
      );
    });

    it('deve pular o reset quando o dia BRT atual já foi resetado', async () => {
      // 2026-12-19T02:30:00Z = 2026-12-18 23:30 BRT (ainda dia 18 no Brasil)
      const now = new Date('2026-12-19T02:30:00.000Z');
      vi.mocked(redisConnection.get).mockResolvedValueOnce('2026-12-18');

      const didReset = await ensureDailyChipCountersReset(now);

      expect(didReset).toBe(false);
      expect(prisma.whatsAppInstance.findMany).not.toHaveBeenCalled();
    });

    it('deve executar reset de recuperação após 00:05 BRT quando último reset foi no dia anterior BRT', async () => {
      const now = new Date('2026-12-19T13:35:00.000Z'); // 10:35 BRT
      vi.mocked(redisConnection.get)
        .mockResolvedValueOnce('2026-12-18') // check inicial
        .mockResolvedValueOnce('2026-12-18') // double-check dentro do lock
        .mockResolvedValueOnce('9'); // redis daily para marcelo
      vi.mocked(redisConnection.set).mockResolvedValue('OK');
      vi.mocked(prisma.whatsAppInstance.findMany).mockResolvedValueOnce([
        makeInstance({ id: 'id-marcelo', name: 'marcelo', maxDailyLimit: 200 }),
      ]);
      vi.mocked(prisma.whatsAppInstance.update).mockResolvedValueOnce(
        makeInstance()
      );

      const didReset = await ensureDailyChipCountersReset(now);

      expect(didReset).toBe(true);
      expect(prisma.whatsAppInstance.update).toHaveBeenCalledWith({
        where: { id: 'id-marcelo' },
        data: expect.objectContaining({ dailyMsgCount: 9 }),
      });
      expect(redisConnection.del).toHaveBeenCalledWith('chip:daily_reset:lock');
    });
  });
});
