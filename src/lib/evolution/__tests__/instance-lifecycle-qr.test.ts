import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
}));

vi.mock('../client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../client')>();
  return {
    ...actual,
    evolutionClient: {
      get: mocks.get,
      post: mocks.post,
      delete: vi.fn(),
    },
  };
});

import { getQRCode } from '../instance-lifecycle';

describe('getQRCode (Evolution Go polling)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.post.mockResolvedValue({
      data: { instance: { instanceName: 'marcela', status: 'created' } },
    });
  });

  it('aguarda e retorna QR code quando /instance/qr responde 400 na 1a tentativa e 200 na 2a', async () => {
    mocks.get
      .mockRejectedValueOnce({
        response: { status: 400, data: { error: 'no QR code available' } },
      })
      .mockResolvedValueOnce({ data: { data: [] } }) // fetchInstances
      .mockResolvedValueOnce({
        data: {
          data: {
            qrcode: 'data:image/png;base64,QR_OK_BASE64',
            code: 'pair-code',
          },
        },
      });

    const res = await getQRCode('marcela');

    expect(res).toEqual({
      base64: 'data:image/png;base64,QR_OK_BASE64',
      code: 'pair-code',
    });
  });
});
