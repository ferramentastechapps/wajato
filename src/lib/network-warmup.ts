import { prisma } from './prisma';
import { redisConnection as redis } from './redis';

/**
 * Network Warmup: Chips conversam entre si em padrão gradual
 *
 * Dia 1-2: Cada chip fala com 1 vizinho (A↔B, B↔C, C↔D)
 * Dia 3-4: Cada chip fala com 2 contatos (+1 novo)
 * Dia 5-6: Cada chip fala com 3 contatos (+1 novo)
 * ...até malha completa
 */

interface ChipWarmupState {
  chipName: string;
  phoneNumber: string;
  currentDay: number;
  activeContacts: string[]; // Phones já conversando
  nextExpansion: Date; // Quando adicionar próximo contato
}

const EXPANSION_INTERVAL_DAYS = 2; // Adiciona 1 contato a cada 2 dias
const MESSAGES_PER_PAIR_PER_DAY = 3; // 3 msgs ida/volta por dia entre cada par

export class NetworkWarmup {

  /**
   * Inicializa aquecimento em rede para todos chips conectados
   */
  static async initialize() {
    const instances = await prisma.whatsAppInstance.findMany({
      where: {
        status: 'CONNECTED',
        phone: { not: null }
      },
      select: { name: true, phone: true }
    });

    if (instances.length < 2) {
      console.log('[NetworkWarmup] Precisa de no mínimo 2 chips conectados');
      return;
    }

    // Cria estado inicial para cada chip
    for (let i = 0; i < instances.length; i++) {
      const chip = instances[i];
      const nextChip = instances[(i + 1) % instances.length];

      const state: ChipWarmupState = {
        chipName: chip.name,
        phoneNumber: chip.phone!,
        currentDay: 1,
        activeContacts: [nextChip.phone!], // Começa com 1 vizinho
        nextExpansion: new Date(Date.now() + EXPANSION_INTERVAL_DAYS * 24 * 60 * 60 * 1000)
      };

      await redis.set(
        `network_warmup:${chip.name}`,
        JSON.stringify(state),
        'EX',
        90 * 24 * 60 * 60 // 90 dias
      );
    }

    console.log(`[NetworkWarmup] Inicializado para ${instances.length} chips`);
  }

  /**
   * Expande rede de contatos (adiciona +1 contato a cada 2 dias)
   */
  static async expandNetwork(chipName: string) {
    const stateStr = await redis.get(`network_warmup:${chipName}`);
    if (!stateStr) return;

    const state: ChipWarmupState = JSON.parse(stateStr);
    const now = new Date();

    if (now < state.nextExpansion) return; // Ainda não é hora

    // Busca todos chips exceto os já conversando
    const allInstances = await prisma.whatsAppInstance.findMany({
      where: {
        status: 'CONNECTED',
        phone: { not: null, notIn: [state.phoneNumber, ...state.activeContacts] }
      },
      select: { phone: true }
    });

    if (allInstances.length === 0) {
      console.log(`[NetworkWarmup] ${chipName} já conversa com todos`);
      return; // Malha completa
    }

    // Adiciona próximo chip na rede
    const nextContact = allInstances[0].phone!;
    state.activeContacts.push(nextContact);
    state.currentDay += EXPANSION_INTERVAL_DAYS;
    state.nextExpansion = new Date(Date.now() + EXPANSION_INTERVAL_DAYS * 24 * 60 * 60 * 1000);

    await redis.set(
      `network_warmup:${chipName}`,
      JSON.stringify(state),
      'EX',
      90 * 24 * 60 * 60
    );

    console.log(`[NetworkWarmup] ${chipName} adicionou ${nextContact} na rede (dia ${state.currentDay})`);
  }

  /**
   * Agenda mensagens entre pares para hoje
   */
  static async scheduleToday() {
    const instances = await prisma.whatsAppInstance.findMany({
      where: { status: 'CONNECTED', phone: { not: null } },
      select: { name: true, phone: true }
    });

    for (const chip of instances) {
      await this.expandNetwork(chip.name); // Checa se precisa expandir

      const stateStr = await redis.get(`network_warmup:${chip.name}`);
      if (!stateStr) continue;

      const state: ChipWarmupState = JSON.parse(stateStr);

      // Agenda N mensagens para cada contato ativo
      for (const targetPhone of state.activeContacts) {
        const targetInstance = instances.find(i => i.phone === targetPhone);
        if (!targetInstance) continue;

        // Cria jobs de envio distribuídos ao longo do dia
        const baseDelay = Math.random() * 12 * 60 * 60; // Próximas 12h

        for (let msgIdx = 0; msgIdx < MESSAGES_PER_PAIR_PER_DAY; msgIdx++) {
          const delay = baseDelay + (msgIdx * 2 * 60 * 60); // Espaça 2h entre msgs

          await redis.zadd(
            'network_warmup:queue',
            Date.now() + delay * 1000,
            JSON.stringify({
              from: chip.name,
              to: targetInstance.name,
              toPhone: targetPhone,
              scheduledFor: new Date(Date.now() + delay * 1000)
            })
          );
        }
      }
    }

    console.log('[NetworkWarmup] Mensagens do dia agendadas');
  }

  /**
   * Processa fila de mensagens (chamado pelo worker a cada 5min)
   */
  static async processQueue() {
    const now = Date.now();

    // Busca mensagens que já devem ser enviadas
    const pending = await redis.zrangebyscore('network_warmup:queue', 0, now);

    if (pending.length === 0) return;

    for (const item of pending) {
      const job = JSON.parse(item);

      try {
        await this.sendWarmupMessage(job.from, job.toPhone);
        await redis.zrem('network_warmup:queue', item); // Remove da fila
      } catch (err: any) {
        console.error(`[NetworkWarmup] Erro ao enviar ${job.from} → ${job.toPhone}:`, err.message);
        // Mantém na fila para retry
      }
    }
  }

  /**
   * Envia mensagem natural de aquecimento entre chips
   */
  private static async sendWarmupMessage(fromChip: string, toPhone: string) {
    // Importa Evolution API dinamicamente para evitar circular dependency
    const { evolutionApi } = await import('./evolution');

    const messages = [
      'Oi! Tudo bem?',
      'E aí, como está?',
      'Fala! Beleza?',
      'Opa! Td certo?',
      'Olá! Como vai?',
      'Ei! Tudo tranquilo?',
      'Fala! Como anda?',
      'Oi! Td bem aí?'
    ];

    const msg = messages[Math.floor(Math.random() * messages.length)];

    await evolutionApi.sendTextMessage(fromChip, toPhone, msg);

    console.log(`[NetworkWarmup] ${fromChip} → ${toPhone}: "${msg}"`);
  }

  /**
   * Reseta sistema (usar apenas se precisar reiniciar)
   */
  static async reset() {
    const keys = await redis.keys('network_warmup:*');
    if (keys.length > 0) {
      await redis.del(...keys);
    }
    console.log('[NetworkWarmup] Sistema resetado');
  }
}
