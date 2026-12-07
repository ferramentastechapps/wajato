import { evolutionApi } from '../lib/evolution';
import { logger } from '../lib/logger';
import { WARMUP_POLLS, WARMUP_VCARDS } from '../lib/warmup-ai';
import type {
  PoolActionParams,
  PoolMessageOutcome,
} from './warmup-pool-actions';

const WARMUP_LOCATIONS = [
  {
    lat: -23.5505,
    lng: -46.6333,
    name: 'Praça da Sé',
    addr: 'Centro, São Paulo - SP, Brasil',
  },
  {
    lat: -23.5617,
    lng: -46.656,
    name: 'Avenida Paulista',
    addr: 'Bela Vista, São Paulo - SP, Brasil',
  },
  {
    lat: -22.9068,
    lng: -43.1729,
    name: 'Centro do Rio',
    addr: 'Rio de Janeiro - RJ, Brasil',
  },
  {
    lat: -15.7942,
    lng: -47.8822,
    name: 'Esplanada dos Ministérios',
    addr: 'Brasília - DF, Brasil',
  },
  {
    lat: -19.9167,
    lng: -43.9345,
    name: 'Praça da Liberdade',
    addr: 'Funcionários, Belo Horizonte - MG, Brasil',
  },
  {
    lat: -25.4284,
    lng: -49.2733,
    name: 'Jardim Botânico',
    addr: 'Curitiba - PR, Brasil',
  },
];

export async function executePoolLocation(
  params: PoolActionParams
): Promise<PoolMessageOutcome> {
  const { finalSender, targetPhone } = params;
  const loc =
    WARMUP_LOCATIONS[Math.floor(Math.random() * WARMUP_LOCATIONS.length)];

  try {
    await evolutionApi.sendTextMessage(
      finalSender,
      targetPhone,
      'Vou te mandar a localização de onde estou agora 📍'
    );
  } catch {
    // non-fatal intro
  }

  const typingDelay = 1500 + Math.random() * 2000;
  await new Promise((r) => setTimeout(r, typingDelay));

  let status = 'SENT';
  try {
    await evolutionApi.sendLocationMessage(
      finalSender,
      targetPhone,
      loc.lat,
      loc.lng,
      loc.name,
      loc.addr
    );
  } catch (err: unknown) {
    logger.error(
      '[Warmup Pool] Erro ao enviar localização:',
      err instanceof Error ? err : { error: String(err) }
    );
    status = 'FAILED';
  }

  return {
    messageText: `[Localização] ${loc.name} - ${loc.addr}`,
    messageType: 'TEXT',
    typingDelay,
    status,
    sentMessageId: null,
  };
}

export async function executePoolPoll(
  params: PoolActionParams
): Promise<PoolMessageOutcome> {
  const { finalSender, targetPhone } = params;
  const poll = WARMUP_POLLS[Math.floor(Math.random() * WARMUP_POLLS.length)];
  const typingDelay = 2000 + Math.random() * 2000;
  await new Promise((r) => setTimeout(r, typingDelay));

  let status = 'SENT';
  try {
    await evolutionApi.sendPollMessage(
      finalSender,
      targetPhone,
      poll.name,
      poll.options
    );
  } catch (err: unknown) {
    logger.error(
      '[Warmup Pool] Erro ao enviar enquete:',
      err instanceof Error ? err : { error: String(err) }
    );
    status = 'FAILED';
  }

  return {
    messageText: `[Enquete] ${poll.name}`,
    messageType: 'TEXT',
    typingDelay,
    status,
    sentMessageId: null,
  };
}

export async function executePoolContact(
  params: PoolActionParams
): Promise<PoolMessageOutcome> {
  const { finalSender, targetPhone } = params;
  const contact =
    WARMUP_VCARDS[Math.floor(Math.random() * WARMUP_VCARDS.length)];

  try {
    await evolutionApi.sendTextMessage(
      finalSender,
      targetPhone,
      'Anote aí o contato que te falei: 📇'
    );
  } catch {
    // non-fatal intro
  }

  const typingDelay = 1500 + Math.random() * 1500;
  await new Promise((r) => setTimeout(r, typingDelay));

  let status = 'SENT';
  try {
    await evolutionApi.sendContactCard(
      finalSender,
      targetPhone,
      contact.displayName,
      contact.vcard
    );
  } catch (err: unknown) {
    logger.error(
      '[Warmup Pool] Erro ao enviar contato:',
      err instanceof Error ? err : { error: String(err) }
    );
    status = 'FAILED';
  }

  return {
    messageText: `[Contato] ${contact.displayName}`,
    messageType: 'TEXT',
    typingDelay,
    status,
    sentMessageId: null,
  };
}
