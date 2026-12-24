import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '../../lib/prisma';
import { queueMessage } from '../../lib/queue';
import { handleFailedMessageDelivery } from '../message-worker-post-send';
import {
  checkAndUpdateCampaignStatus,
  checkCampaignDegradation,
  scheduleNextInCampaign,
} from '../message-worker-status';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    contact: {
      findUnique: vi.fn().mockResolvedValue({ tags: [] }),
      update: vi.fn().mockResolvedValue({}),
    },
    messageLog: {
      update: vi.fn().mockResolvedValue({}),
    },
  },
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

vi.mock('../../lib/template-followup-queue', () => ({
  queueTemplateDownloadCheck: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../lib/message-log-tracking', () => ({
  recordMessageLogMainInstance: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../lib/crm-pipeline', () => ({
  advanceContactCrmStage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../message-worker-status', () => ({
  checkAndUpdateCampaignStatus: vi.fn().mockResolvedValue(undefined),
  checkCampaignDegradation: vi.fn().mockResolvedValue(undefined),
  computeBatchAwareNextDelayMs: vi.fn().mockResolvedValue(5000),
  scheduleNextInCampaign: vi.fn().mockResolvedValue(undefined),
}));

describe('handleFailedMessageDelivery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('marca FAILED definitivamente sem lançar erro nem reenfileirar o mesmo número', async () => {
    await expect(
      handleFailedMessageDelivery({
        messageLogId: 'log-1',
        campaignId: 'camp-1',
        contactId: 'contact-1',
        phone: '5511999999999',
        activeInstanceName: 'chip-1',
        lastErrorMsg: 'connection closed',
      })
    ).resolves.toBeUndefined();

    expect(prisma.contact.update).toHaveBeenCalledWith({
      where: { id: 'contact-1' },
      data: { tags: ['falha-envio'] },
    });
    expect(prisma.messageLog.update).toHaveBeenCalledWith({
      where: { id: 'log-1' },
      data: { status: 'FAILED', error: 'connection closed' },
    });
    expect(queueMessage).not.toHaveBeenCalled();
    expect(checkCampaignDegradation).toHaveBeenCalledWith('camp-1');
    expect(checkAndUpdateCampaignStatus).toHaveBeenCalledWith('camp-1');
    expect(scheduleNextInCampaign).toHaveBeenCalledWith('camp-1', 5000);
  });
});
