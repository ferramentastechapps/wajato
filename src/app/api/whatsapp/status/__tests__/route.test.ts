import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { GET } from '../route';
import { prisma } from '@/lib/prisma';
import { evolutionApi } from '@/lib/evolution';

// Mock da sessão
vi.mock('@/lib/auth', () => {
  return {
    getSessionUser: vi
      .fn()
      .mockResolvedValue({ id: 'user-1', role: 'ADMIN', companyId: null }),
  };
});

// Mock do prisma (cache de status no banco)
vi.mock('@/lib/prisma', () => {
  return {
    prisma: {
      whatsAppInstance: {
        findFirst: vi.fn(),
      },
    },
  };
});

// Mock da Evolution API (estado real do gateway)
vi.mock('@/lib/evolution', () => {
  return {
    evolutionApi: {
      fetchInstances: vi.fn(),
    },
  };
});

const findFirst = prisma.whatsAppInstance.findFirst as unknown as Mock<
  () => Promise<{ name: string; status: string } | null>
>;
const fetchInstances = evolutionApi.fetchInstances as unknown as Mock<
  () => Promise<Array<{ name: string; connectionStatus: string }>>
>;

beforeEach(() => {
  vi.clearAllMocks();
  findFirst.mockResolvedValue(null);
  fetchInstances.mockResolvedValue([]);
});

describe('GET /api/whatsapp/status', () => {
  it('mostra CONNECTED quando o gateway tem chip online, mesmo com o banco desatualizado', async () => {
    // Banco sem nenhuma instância CONNECTED (cache velho/envenenado),
    // mas o gateway — a fonte que a tela de Conexões usa — tem chip 'open'.
    findFirst.mockResolvedValue(null);
    fetchInstances.mockResolvedValue([
      { name: 'diogo', connectionStatus: 'open' },
    ]);

    const res = await GET();
    const body = await res.json();

    expect(body.status).toBe('CONNECTED');
  });

  it('mostra INITIALIZING quando o gateway só tem chip conectando', async () => {
    fetchInstances.mockResolvedValue([
      { name: 'diogo', connectionStatus: 'connecting' },
    ]);

    const res = await GET();
    const body = await res.json();

    expect(body.status).toBe('INITIALIZING');
  });

  it('mostra DISCONNECTED quando o gateway responde e nenhum chip está online', async () => {
    fetchInstances.mockResolvedValue([
      { name: 'diogo', connectionStatus: 'close' },
    ]);
    // Mesmo que o banco diga CONNECTED, quem manda é o gateway quando ele responde
    findFirst.mockResolvedValue({ name: 'diogo', status: 'CONNECTED' });

    const res = await GET();
    const body = await res.json();

    expect(body.status).toBe('DISCONNECTED');
  });

  it('cai para o banco quando o gateway não devolve nenhuma instância', async () => {
    fetchInstances.mockResolvedValue([]);
    findFirst.mockResolvedValue({ name: 'diogo', status: 'CONNECTED' });

    const res = await GET();
    const body = await res.json();

    expect(body.status).toBe('CONNECTED');
  });

  it('cai para o banco quando o gateway lança erro', async () => {
    fetchInstances.mockRejectedValue(new Error('gateway fora do ar'));
    findFirst.mockResolvedValue(null);

    const res = await GET();
    const body = await res.json();

    expect(body.status).toBe('DISCONNECTED');
  });
});
