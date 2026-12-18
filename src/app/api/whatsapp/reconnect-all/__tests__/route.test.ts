import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { POST } from '../route';
import { getSessionUser } from '@/lib/auth';
import { reconnectAllGatewayChips } from '@/lib/whatsapp/reconnect-gateway';

vi.mock('@/lib/auth', () => ({
  getSessionUser: vi.fn(),
}));

vi.mock('@/lib/whatsapp/reconnect-gateway', () => ({
  reconnectAllGatewayChips: vi.fn(),
}));

const mockGetSessionUser = getSessionUser as unknown as Mock;
const mockReconnectAll = reconnectAllGatewayChips as unknown as Mock;

beforeEach(() => {
  vi.clearAllMocks();
});

describe('POST /api/whatsapp/reconnect-all', () => {
  it('retorna 401 quando usuário não está autenticado', async () => {
    mockGetSessionUser.mockResolvedValue(null);

    const res = await POST();
    expect(res.status).toBe(401);
    expect(mockReconnectAll).not.toHaveBeenCalled();
  });

  it('retorna 403 quando usuário é VIEWER', async () => {
    mockGetSessionUser.mockResolvedValue({
      id: 'u1',
      role: 'VIEWER',
      companyId: null,
    });

    const res = await POST();
    expect(res.status).toBe(403);
    expect(mockReconnectAll).not.toHaveBeenCalled();
  });

  it('executa reconexão em lote para usuário autorizado', async () => {
    mockGetSessionUser.mockResolvedValue({
      id: 'u1',
      role: 'ADMIN',
      companyId: null,
    });
    mockReconnectAll.mockResolvedValue({
      total: 2,
      connectedCount: 2,
      disconnectedCount: 0,
      connectedNames: ['mara', 'caio'],
      disconnectedNames: [],
      gatewayRestarted: true,
    });

    const res = await POST();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.connectedCount).toBe(2);
    expect(body.gatewayRestarted).toBe(true);
  });

  it('retorna 500 se a reconexão falhar', async () => {
    mockGetSessionUser.mockResolvedValue({
      id: 'u1',
      role: 'OPERATOR',
      companyId: 'c1',
    });
    mockReconnectAll.mockRejectedValue(new Error('gateway indisponível'));

    const res = await POST();
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.message).toBe('gateway indisponível');
  });
});
