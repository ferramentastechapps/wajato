import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export async function listInstancesBasicForConnect() {
  return prisma.whatsAppInstance.findMany({
    orderBy: { name: 'asc' },
    select: {
      name: true,
      status: true,
      phone: true,
      dailyMsgCount: true,
      maxDailyLimit: true,
      dailyLimitToday: true,
      warmupStage: true,
    },
  });
}

export async function updateInstanceStatusMany(name: string, status: string) {
  return prisma.whatsAppInstance.updateMany({
    where: { name },
    data: { status },
  });
}

export async function findOldestInstanceForConnect() {
  return prisma.whatsAppInstance.findFirst({
    orderBy: { updatedAt: 'asc' },
  });
}

export async function updateInstanceQrAndStatusById(
  id: string,
  status: string,
  qrCode: string | null
) {
  return prisma.whatsAppInstance.update({
    where: { id },
    data: {
      status,
      qrCode,
      updatedAt: new Date(),
    },
  });
}

export async function ensureAutoWarmupForConnectedInstance(
  instanceName: string
) {
  const hasWarmup = await prisma.warmupCampaign.findFirst({
    where: {
      sourceInstance: instanceName,
      status: { in: ['RUNNING', 'PAUSED'] },
    },
  });
  if (hasWarmup) return;

  const otherChips = await prisma.whatsAppInstance.findMany({
    where: {
      status: 'CONNECTED',
      phone: { not: null },
      name: { not: instanceName },
    },
    select: { phone: true, profileName: true, name: true },
  });

  const phones = otherChips
    .map((c) => c.phone)
    .filter((p): p is string => Boolean(p));
  if (phones.length === 0) return;

  await prisma.warmupCampaign.create({
    data: {
      name: `Auto: ${instanceName}`,
      sourceInstance: instanceName,
      targetInstance: null,
      targetPhone: phones[0],
      targetPhones: phones.join(','),
      isGroup: false,
      isPrimaryContact: true,
      stage: 'FOUNDATION',
      continuousMode: true,
      totalDays: 30,
      currentDay: 1,
      targetMsgsToday: 5,
      initialMsgsPerDay: 5,
      maxMsgsPerDay: 150,
      startHour: 8,
      endHour: 22,
      morningQuota: 2,
      afternoonQuota: 2,
      eveningQuota: 1,
    },
  });
}

export async function findInstanceByStatusForGlobal(status: string) {
  return prisma.whatsAppInstance.findFirst({ where: { status } });
}

export async function markInstanceDisconnectedByName(name: string) {
  return prisma.whatsAppInstance.update({
    where: { name },
    data: {
      status: 'DISCONNECTED',
      qrCode: null,
      updatedAt: new Date(),
    },
  });
}

export async function listInstancesForSession(companyId?: string | null) {
  const where: Prisma.WhatsAppInstanceWhereInput =
    companyId !== undefined ? { companyId: companyId || '__none__' } : {};

  return prisma.whatsAppInstance.findMany({
    where,
    include: { company: { select: { id: true, name: true } } },
    orderBy: { name: 'asc' },
  });
}

export async function findInstanceByName(name: string) {
  return prisma.whatsAppInstance.findUnique({ where: { name } });
}

export async function createWhatsAppInstanceRecord(data: {
  name: string;
  status: string;
  qrCode: string | null;
  proxy: string | null;
  companyId: string | null;
}) {
  return prisma.whatsAppInstance.create({ data });
}

export async function updateInstanceSyncStateByName(
  name: string,
  status: string,
  qrCode: string | null
) {
  return prisma.whatsAppInstance.update({
    where: { name },
    data: { status, qrCode, updatedAt: new Date() },
  });
}

export async function logoutInstanceRecordByName(name: string) {
  return prisma.whatsAppInstance.update({
    where: { name },
    data: {
      status: 'DISCONNECTED',
      qrCode: null,
      profilePicUrl: null,
      profileName: null,
      updatedAt: new Date(),
    },
  });
}

export async function deleteInstanceRecordByName(name: string) {
  return prisma.whatsAppInstance.delete({ where: { name } });
}

export async function clearOtherOfficialInstances(
  companyId: string,
  excludeName: string
) {
  return prisma.whatsAppInstance.updateMany({
    where: { companyId, name: { not: excludeName }, isOfficial: true },
    data: { isOfficial: false },
  });
}

export async function updateInstanceFieldsByName(
  name: string,
  data: Prisma.WhatsAppInstanceUpdateInput
) {
  return prisma.whatsAppInstance.update({ where: { name }, data });
}

export async function updateInstancePairingPhone(
  name: string,
  formattedPhone: string
) {
  return prisma.whatsAppInstance.update({
    where: { name },
    data: {
      phone: formattedPhone,
      status: 'INITIALIZING',
      qrCode: null,
    },
  });
}

export async function updateInstanceSyncOnly(name: string, status: string) {
  return prisma.whatsAppInstance.update({
    where: { name },
    data: { status, updatedAt: new Date() },
  });
}

export async function syncGatewayConnectionState(
  name: string,
  connected: boolean
) {
  return prisma.whatsAppInstance.updateMany({
    where: { name },
    data: connected
      ? { status: 'CONNECTED', qrCode: null, updatedAt: new Date() }
      : { status: 'DISCONNECTED', updatedAt: new Date() },
  });
}

export async function findInstanceAlertDiagnosticsRecords(name: string) {
  const [
    failedMessageLogs,
    outboundMessageLogs,
    warmupLogs,
    warmupPoolLogs,
    lastInboundChat,
    warmupCampaigns,
    warmupPools,
  ] = await Promise.all([
    prisma.messageLog.findMany({
      where: {
        status: 'FAILED',
        OR: [{ instanceName: name }, { hookInstanceName: name }],
      },
      orderBy: { updatedAt: 'desc' },
      take: 15,
      select: {
        id: true,
        error: true,
        sentAt: true,
        hookSentAt: true,
        updatedAt: true,
        contact: { select: { phone: true, name: true } },
        campaign: { select: { name: true } },
      },
    }),
    prisma.messageLog.findMany({
      where: {
        OR: [
          { instanceName: name, sentAt: { not: null } },
          { hookInstanceName: name, hookSentAt: { not: null } },
        ],
      },
      orderBy: { updatedAt: 'desc' },
      take: 10,
      select: {
        instanceName: true,
        hookInstanceName: true,
        sentAt: true,
        hookSentAt: true,
        repliedAt: true,
        hookRepliedAt: true,
        updatedAt: true,
        status: true,
        contact: { select: { phone: true, name: true } },
      },
    }),
    prisma.warmupLog.findMany({
      where: { fromInstance: name },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        toPhone: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.warmupPoolLog.findMany({
      where: { fromInstance: name },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        toInstance: true,
        status: true,
        createdAt: true,
      },
    }),
    prisma.chatMessage.findFirst({
      where: { instanceName: name, fromMe: false },
      orderBy: { timestamp: 'desc' },
      select: { createdAt: true, timestamp: true },
    }),
    prisma.warmupCampaign.findMany({
      where: {
        OR: [{ sourceInstance: name }, { targetInstance: name }],
      },
      orderBy: { currentDay: 'desc' },
    }),
    prisma.warmupPool.findMany({
      where: { instanceNames: { has: name } },
      orderBy: { currentDay: 'desc' },
    }),
  ]);

  return {
    failedMessageLogs,
    outboundMessageLogs,
    warmupLogs,
    warmupPoolLogs,
    lastInboundChat,
    warmupCampaigns,
    warmupPools,
  };
}
