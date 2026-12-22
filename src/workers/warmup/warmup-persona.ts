import { type ChatMessage, detectPersonaKind } from '../../lib/warmup-ai';

export type MessageAction =
  | 'TEXT'
  | 'EMOJI'
  | 'REACTION'
  | 'STICKER'
  | 'AUDIO'
  | 'STATUS'
  | 'LOCATION'
  | 'IMAGE'
  | 'POLL'
  | 'CONTACT';

export const WARMUP_STICKER_URLS = [
  'https://www.gstatic.com/webp/gallery3/1.webp',
  'https://www.gstatic.com/webp/gallery3/2.webp',
  'https://www.gstatic.com/webp/gallery3/3.webp',
];

export const WARMUP_IMAGE_URLS = [
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&auto=format&fit=crop',
];

export const WARMUP_STATUS_TEXTS = [
  'Café passado antes da primeira call do dia ☕💻',
  'Treino pago por hoje, agora sim o dia começa 💪🔥',
  'Alguém indica uma série boa pra começar hoje à noite? 🎬🍿',
  'Sextou ou ainda falta muito pra acabar a semana? 😅',
  'Aquela pausa rápida pro lanche antes de voltar pro foco 🥪☕',
  'Final de tarde bonito hoje por aqui 🌇✨',
  'Testando umas receitas novas na airfryer hoje 😂🍗',
  'Foco total nas entregas da semana 🚀',
];

export const WARMUP_LOCATIONS = [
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

const MALE_EXCEPTIONS = [
  'felipe',
  'henrique',
  'alexandre',
  'guilherme',
  'andre',
  'andré',
  'lucas',
  'mateus',
  'matheus',
  'jonas',
  'gabriel',
  'rafael',
  'miguel',
  'samuel',
  'daniel',
  'misael',
  'israel',
  'santos',
  'sousa',
  'silva',
  'alan',
  'caio',
  'bernardo',
  'marcelo',
  'bruno',
  'joao',
  'joão',
  'pedro',
  'rodrigo',
  'thiago',
  'tiago',
  'gustavo',
  'lucio',
  'lúcio',
  'otavio',
  'otávio',
];

const FEMALE_EXCEPTIONS = [
  'beatriz',
  'alice',
  'irene',
  'inete',
  'elisabeth',
  'elisabete',
  'ruth',
  'raquel',
  'ester',
  'helen',
  'yasmin',
  'iasmin',
  'miriam',
  'carol',
  'caroline',
  'aline',
  'gisele',
  'michele',
  'solange',
  'rose',
];

function detectGenderFromName(name: string): 'M' | 'F' {
  const cleanName = name.trim().toLowerCase();
  const matches = (ex: string) =>
    cleanName === ex ||
    cleanName.startsWith(`${ex} `) ||
    cleanName.endsWith(` ${ex}`);

  if (MALE_EXCEPTIONS.some(matches)) return 'M';
  if (FEMALE_EXCEPTIONS.some(matches)) return 'F';
  if (cleanName.endsWith('a') || cleanName.endsWith('as')) return 'F';
  return 'M';
}

function getGenderPromptRefinements(
  sourceInstName: string,
  targetInstName?: string | null
): string {
  if (!targetInstName) return '';
  const genderA = detectGenderFromName(sourceInstName);
  const genderB = detectGenderFromName(targetInstName);

  if (genderA === 'M' && genderB === 'M') {
    return '\n\nCONVENÇÃO DE GÊNERO: A conversa é entre dois homens brasileiros que são amigos. Use gírias e termos típicos de amizade masculina brasileira (como "mano", "cara", "véi", "velho", "parça", "brother"). Foque em assuntos comuns desse grupo (futebol, games, memes zueira, etc.).';
  }
  if (genderA === 'F' && genderB === 'F') {
    return '\n\nCONVENÇÃO DE GÊNERO: A conversa é entre duas mulheres brasileiras que são amigas. Use termos e gírias típicas de amizade feminina (como "miga", "amiga", "mulher", "linda", "fofa"). Foque em assuntos comuns de rotina, fofocas leves, trabalho, etc.';
  }
  return '\n\nCONVENÇÃO DE GÊNERO: A conversa é entre um homem e uma mulher que são amigos próximos (amizade platônica). Mantenha um tom casual, respeitoso e amigável, sem segundas intenções. Use gírias neutras e termos amigáveis.';
}

export function isNamoroCampaign(campaign: {
  name?: string | null;
  customContext?: string | null;
}): boolean {
  const n = campaign.name?.toLowerCase() || '';
  const c = campaign.customContext?.toLowerCase() || '';
  return (
    n.includes('namoro') ||
    n.includes('namorado') ||
    c.includes('namorado') ||
    c.includes('namoro') ||
    c.includes('relacionamento')
  );
}

const NAMORO_ACTION_THRESHOLDS: Array<[number, MessageAction]> = [
  [80, 'TEXT'],
  [90, 'REACTION'],
  [96, 'AUDIO'],
  [99, 'STICKER'],
];

const FRIEND_ACTION_THRESHOLDS: Array<[number, MessageAction]> = [
  [75, 'TEXT'],
  [83, 'REACTION'],
  [89, 'AUDIO'],
  [93, 'IMAGE'],
  [95, 'STICKER'],
  [97, 'POLL'],
  [99, 'LOCATION'],
];

export function chooseCampaignMessageAction(campaign: {
  name?: string | null;
  customContext?: string | null;
}): MessageAction {
  const isNamoro = isNamoroCampaign(campaign);
  const rand = Math.random() * 100;
  const thresholds = isNamoro
    ? NAMORO_ACTION_THRESHOLDS
    : FRIEND_ACTION_THRESHOLDS;
  const matched = thresholds.find(([limit]) => rand < limit);
  return matched ? matched[1] : isNamoro ? 'IMAGE' : 'CONTACT';
}

function shouldApplyGenderRefinement(
  campaign: {
    name?: string | null;
    targetInstance?: string | null;
    customContext?: string | null;
  },
  personaKind: string
): boolean {
  if (personaKind !== 'friend' || !campaign.targetInstance) return false;
  const ctx = campaign.customContext || '';
  const name = campaign.name?.toLowerCase() || '';
  return (
    ctx.includes('amigos brasileiros') ||
    name.includes('amizade') ||
    ctx.toLowerCase().includes('amizade casual')
  );
}

export function buildWarmupPersonaContext(
  campaign: {
    name?: string | null;
    targetInstance?: string | null;
    customContext?: string | null;
    currentDay: number;
  },
  sourceInstance: string,
  topic: string
): {
  personaContext: string;
  isNamoro: boolean;
  historyPlaceholder?: ChatMessage[];
} {
  const targetName = campaign.targetInstance || 'seu parceiro(a)';
  let personaContext = `Você está controlando a persona da instância "${sourceInstance}".
Você está conversando com a pessoa/instância "${targetName}".
Mantenha a consistência da persona: você é "${sourceInstance}" e está enviando a mensagem na primeira pessoa para "${targetName}".

Contexto geral da conversa:
${campaign.customContext || `Você é ${sourceInstance}.`}
Dia ${campaign.currentDay} de conversa. Assunto: ${topic}`;

  const personaKind = detectPersonaKind(
    `${campaign.name || ''} ${campaign.customContext || ''}`
  );
  const isNamoro = personaKind === 'love';
  if (isNamoro) {
    personaContext +=
      '\n\nCONVENÇÃO DE NAMORO: Esta conversa é entre um casal de namorados em um relacionamento carinhoso. Responda afetuosamente com termos como "amor", "vida", "morem". NUNCA use gírias brutas como "mano", "véi" ou "cara".';
  }

  if (shouldApplyGenderRefinement(campaign, personaKind)) {
    personaContext += getGenderPromptRefinements(
      sourceInstance,
      campaign.targetInstance
    );
  }

  return { personaContext, isNamoro };
}
