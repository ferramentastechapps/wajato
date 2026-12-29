import { prisma } from './prisma';
import { redisConnection as redis } from './redis';
import { logger } from './logger';
import { reportChipSuccess } from './chip-router';
import { getChipCategoryDailyCount } from './warmup-rate-limiter';
import {
  allowedContactsForDay,
  messagesPerPairForDay,
  selectActiveContacts,
  warmupDateKey,
  warmupDay,
} from './network-warmup-ramp';

/**
 * Network Warmup: Chips conversam entre si em padrão gradual
 *
 * Dia 1-2: Cada chip fala com 1 vizinho só, 1 mensagem/dia
 * Dia 3-4: 2 contatos, 2 mensagens por par/dia
 * Dia 5-6: 3 contatos, 3 mensagens por par/dia (teto)
 * Depois: +1 contato a cada 2 dias.
 *
 * Só participa chip com autoWarmup ligado (remetente e destinatário).
 * Agendamento é 1x por dia por chip e o envio é no máximo 1 mensagem
 * por rodada do scheduler (5 min) — nada de inundar a fila nem
 * começar com todas as conversas de uma vez (chip caiu assim em
 * 2026-12-29).
 */

interface ChipWarmupState {
  chipName: string;
  phoneNumber: string;
  currentDay: number;
  activeContacts: string[];
  nextExpansion: Date;
  startedAt?: string;
}

interface NetworkWarmupJob {
  from: string;
  to: string;
  toPhone: string;
  /** Jobs antigos sem dayKey são da fila inundada pré-ramp: descartar. */
  dayKey?: string;
  idx?: number;
}

const EXPANSION_INTERVAL_DAYS = 2;

const WARMUP_GREETINGS = [
  'E aí, tudo certo por aí?',
  'Opa! Como tá o dia hoje?',
  'Fala! Conseguiu resolver aquilo?',
  'Oi! Passando só pra dar um alô',
  'Salve! Tudo tranquilo hoje?',
  'E aí, sobrevivendo à semana? kkk',
  'Opa, beleza? Como tão as coisas?',
  'Oi! Td em ordem por aí?',
  'Fala mano, de boa?',
  'E aí, já tomou um café hoje? ☕',
  'Opa! Muita correria por aí?',
  'Oi! Tá tranquilo agora?',
];

async function sendWarmupMessage(fromChip: string, toPhone: string) {
  const { evolutionApi } = await import('./evolution');
  const msg =
    WARMUP_GREETINGS[Math.floor(Math.random() * WARMUP_GREETINGS.length)];

  await evolutionApi.sendTextMessage(fromChip, toPhone, msg);
  logger.info(`[NetworkWarmup] ${fromChip} → ${toPhone}: "${msg}"`);
}

async function initialize(): Promise<void> {
  const rawInstances = await prisma.whatsAppInstance.findMany({
    where: { status: 'CONNECTED', phone: { not: null }, autoWarmup: true },
    select: { name: true, phone: true },
  });
  const instances = rawInstances.filter(
    (inst): inst is { name: string; phone: string } => Boolean(inst.phone)
  );

  if (instances.length < 2) {
    logger.info('[NetworkWarmup] Precisa de no mínimo 2 chips conectados');
    return;
  }

  for (let i = 0; i < instances.length; i++) {
    const chip = instances[i];
    const nextChip = instances[(i + 1) % instances.length];

    const state: ChipWarmupState = {
      chipName: chip.name,
      phoneNumber: chip.phone,
      currentDay: 1,
      activeContacts: [nextChip.phone],
      nextExpansion: new Date(
        Date.now() + EXPANSION_INTERVAL_DAYS * 24 * 60 * 60 * 1000
      ),
      startedAt: new Date().toISOString(),
    };

    // NX: não reinicia o ramp de quem já estava aquecendo.
    await redis.set(
      `network_warmup:${chip.name}`,
      JSON.stringify(state),
      'EX',
      90 * 24 * 60 * 60,
      'NX'
    );
  }

  logger.info(`[NetworkWarmup] Inicializado para ${instances.length} chips`);
}

async function expandNetwork(chipName: string): Promise<void> {
  const stateStr = await redis.get(`network_warmup:${chipName}`);
  if (!stateStr) return;

  const state = JSON.parse(stateStr) as ChipWarmupState;
  if (new Date() < state.nextExpansion) return;
  const day = state.startedAt
    ? warmupDay(new Date(state.startedAt))
    : state.currentDay;
  if (state.activeContacts.length >= allowedContactsForDay(day)) return;

  const allInstances = await prisma.whatsAppInstance.findMany({
    where: {
      status: 'CONNECTED',
      autoWarmup: true,
      phone: { not: null, notIn: [state.phoneNumber, ...state.activeContacts] },
    },
    select: { phone: true },
  });

  const nextContact = allInstances[0]?.phone;
  if (!nextContact) {
    logger.info(`[NetworkWarmup] ${chipName} já conversa com todos`);
    return;
  }

  state.activeContacts.push(nextContact);
  state.currentDay += EXPANSION_INTERVAL_DAYS;
  state.nextExpansion = new Date(
    Date.now() + EXPANSION_INTERVAL_DAYS * 24 * 60 * 60 * 1000
  );

  await redis.set(
    `network_warmup:${chipName}`,
    JSON.stringify(state),
    'EX',
    90 * 24 * 60 * 60
  );

  logger.info(
    `[NetworkWarmup] ${chipName} adicionou ${nextContact} na rede (dia ${state.currentDay})`
  );
}

async function scheduleToday(): Promise<void> {
  const instances = await prisma.whatsAppInstance.findMany({
    where: { status: 'CONNECTED', phone: { not: null }, autoWarmup: true },
    select: { name: true, phone: true },
  });
  const eligible = instances.filter(
    (inst): inst is { name: string; phone: string } => Boolean(inst.phone)
  );
  if (eligible.length < 2) return;

  const dayKey = warmupDateKey();

  for (let i = 0; i < eligible.length; i++) {
    const chip = eligible[i];

    // 1 agendamento por dia por chip: o scheduler roda a cada 5 min e
    // antes reagendava tudo a cada rodada, inundando a fila.
    const claimed = await redis.set(
      `network_warmup:scheduled:${chip.name}:${dayKey}`,
      '1',
      'EX',
      36 * 60 * 60,
      'NX'
    );
    if (!claimed) continue;

    await expandNetwork(chip.name);

    let stateStr = await redis.get(`network_warmup:${chip.name}`);
    if (!stateStr) {
      // Chip ligou o auto-aquecimento agora: começa com 1 conversa só.
      const nextChip = eligible[(i + 1) % eligible.length];
      const state: ChipWarmupState = {
        chipName: chip.name,
        phoneNumber: chip.phone,
        currentDay: 1,
        activeContacts: [nextChip.phone],
        nextExpansion: new Date(
          Date.now() + EXPANSION_INTERVAL_DAYS * 24 * 60 * 60 * 1000
        ),
        startedAt: new Date().toISOString(),
      };
      await redis.set(
        `network_warmup:${chip.name}`,
        JSON.stringify(state),
        'EX',
        90 * 24 * 60 * 60
      );
      stateStr = JSON.stringify(state);
    }

    const state = JSON.parse(stateStr) as ChipWarmupState;
    const day = state.startedAt
      ? warmupDay(new Date(state.startedAt))
      : state.currentDay;
    const contacts = selectActiveContacts(state.activeContacts, day);
    const msgsPerPair = messagesPerPairForDay(day);

    for (const targetPhone of contacts) {
      const targetInstance = eligible.find((inst) => inst.phone === targetPhone);
      if (!targetInstance) continue;

      // Primeira mensagem só depois de 30-90 min; seguintes espaçadas.
      const baseDelay = 30 * 60 + Math.random() * 60 * 60;
      for (let msgIdx = 0; msgIdx < msgsPerPair; msgIdx++) {
        const delay = baseDelay + msgIdx * 2 * 60 * 60;
        // Membro determinístico: reagendar o mesmo dia não duplica.
        await redis.zadd(
          'network_warmup:queue',
          Date.now() + delay * 1000,
          JSON.stringify({
            from: chip.name,
            to: targetInstance.name,
            toPhone: targetPhone,
            dayKey,
            idx: msgIdx,
          })
        );
      }
    }
    logger.info(
      `[NetworkWarmup] ${chip.name}: dia ${day}, ${contacts.length} conversa(s), ${msgsPerPair} msg/par`
    );
  }
}

async function processQueue(): Promise<void> {
  const now = Date.now();
  const pending = await redis.zrangebyscore('network_warmup:queue', 0, now);
  if (pending.length === 0) return;

  let sentThisRun = 0;
  for (const item of pending) {
    const job = JSON.parse(item) as NetworkWarmupJob;
    // Fila antiga (pré-ramp) vinha inundada: descarta sem enviar.
    if (!job.dayKey) {
      await redis.zrem('network_warmup:queue', item);
      continue;
    }
    // No máximo 1 envio por rodada (scheduler a cada 5 min).
    if (sentThisRun >= 1) break;
    try {
      const [sender, receiver] = await Promise.all([
        prisma.whatsAppInstance.findUnique({
          where: { name: job.from },
          select: { status: true, autoWarmup: true },
        }),
        prisma.whatsAppInstance.findUnique({
          where: { name: job.to },
          select: { status: true, autoWarmup: true },
        }),
      ]);
      if (
        sender?.status !== 'CONNECTED' ||
        !sender.autoWarmup ||
        receiver?.status !== 'CONNECTED' ||
        !receiver.autoWarmup
      ) {
        await redis.zrem('network_warmup:queue', item);
        continue;
      }
      const chip = await prisma.whatsAppInstance.findUnique({
        where: { name: job.from },
        select: {
          dailyMsgCount: true,
          dailyLimitToday: true,
          maxDailyLimit: true,
          warmupDailyMsgCount: true,
          warmupDailyLimit: true,
        },
      });
      if (chip) {
        const redisWarmup = await getChipCategoryDailyCount(
          job.from,
          'WARMUP'
        ).catch(() => 0);
        const warmupCount = Math.max(
          chip.warmupDailyMsgCount ?? 0,
          redisWarmup
        );
        const warmupCap = chip.warmupDailyLimit ?? 100;
        const totalCap = chip.dailyLimitToday || chip.maxDailyLimit || 200;
        if (warmupCount >= warmupCap || chip.dailyMsgCount >= totalCap) {
          logger.info(
            `[NetworkWarmup] ${job.from} atingiu limite diário de aquecimento (${warmupCount}/${warmupCap}).`
          );
          await redis.zrem('network_warmup:queue', item);
          continue;
        }
      }
      await sendWarmupMessage(job.from, job.toPhone);
      sentThisRun += 1;
      await reportChipSuccess(job.from, 'WARMUP');
      await redis.zrem('network_warmup:queue', item);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      logger.error(
        `[NetworkWarmup] Erro ao enviar ${job.from} → ${job.toPhone}:`,
        { error: message }
      );
    }
  }
}

async function reset(): Promise<void> {
  const keys = await redis.keys('network_warmup:*');
  if (keys.length > 0) {
    await redis.del(...keys);
  }
  logger.info('[NetworkWarmup] Sistema resetado');
}

export const NetworkWarmup = {
  initialize,
  expandNetwork,
  scheduleToday,
  processQueue,
  reset,
};
